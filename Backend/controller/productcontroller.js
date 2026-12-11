const mongoose = require('mongoose');
const Product = require('../model/product.model.js');
const cloudinary = require('../config/cloudinary.js');
const { parsePagination, setPaginationHeaders } = require('../utilis/pagination');

const TEXT_FIELDS = {
  name: 100,
  description: 2000,
  category: 80
};

function parseProductInput(body, partial = false) {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const data = {};
  const errors = [];

  for (const [field, maxLength] of Object.entries(TEXT_FIELDS)) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) {
      if (!partial) errors.push(`${field} is required.`);
      continue;
    }

    if (typeof input[field] !== 'string') {
      errors.push(`${field} must be text.`);
      continue;
    }

    const value = input[field].trim();
    if (!value) {
      errors.push(`${field} is required.`);
    } else if (value.length > maxLength) {
      errors.push(`${field} must be at most ${maxLength} characters.`);
    } else {
      data[field] = value;
    }
  }

  for (const field of ['price', 'stock']) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) {
      if (!partial) errors.push(`${field} is required.`);
      continue;
    }

    const rawValue = input[field];
    const value = typeof rawValue === 'string' && rawValue.trim() !== ''
      ? Number(rawValue)
      : rawValue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      errors.push(`${field} must be a non-negative number.`);
    } else if (field === 'stock' && !Number.isInteger(value)) {
      errors.push('stock must be a whole number.');
    } else {
      data[field] = value;
    }
  }

  return { data, errors };
}

function getImageMimeType(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function isValidProductImage(file) {
  return Boolean(file && getImageMimeType(file.buffer) === file.mimetype);
}

function uploadProductImage(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'gayatri-traders/products',
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        overwrite: false
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result || !result.secure_url || !result.public_id) {
          return reject(new Error('Cloudinary did not return secure image metadata.'));
        }
        return resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.on('error', reject);
    stream.end(file.buffer);
  });
}

async function deleteCloudinaryImage(publicId) {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true });
}

function handleProductError(operation, res, error) {
  console.error(`${operation}:`, error);
  const invalidInput = error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError;
  return res.status(invalidInput ? 400 : 500).json({
    message: invalidInput ? 'Product data is invalid.' : 'Could not complete the product request.'
  });
}

const getProducts = async (req, res) => {
  const pagination = parsePagination(req.query);
  if (!pagination) {
    return res.status(400).json({ message: 'Page and limit must be positive integers.' });
  }

  try {
    const [products, total] = await Promise.all([
      Product.find({})
        .sort({ createdAt: -1, _id: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      Product.countDocuments({})
    ]);

    setPaginationHeaders(res, pagination, total);
    return res.json(products);
  } catch (error) {
    return handleProductError('Could not fetch products', res, error);
  }
};

const getProductById = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Product ID is invalid.' });
  }

  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    return res.json(product);
  } catch (error) {
    return handleProductError('Could not fetch product', res, error);
  }
};

const createProduct = async (req, res) => {
  const { data, errors } = parseProductInput(req.body);
  if (errors.length) {
    return res.status(400).json({ message: 'Product data is invalid.', errors });
  }
  if (req.file && !isValidProductImage(req.file)) {
    return res.status(400).json({ message: 'Image contents do not match an allowed image format.' });
  }

  let uploadedImage;
  try {
    const product = new Product(data);
    const validationError = product.validateSync();
    if (validationError) {
      return res.status(400).json({ message: 'Product data is invalid.' });
    }
    if (req.file) {
      uploadedImage = await uploadProductImage(req.file);
      product.imageURL = uploadedImage.url;
      product.imagePublicId = uploadedImage.publicId;
    }

    await product.save();
    return res.status(201).json(product);
  } catch (error) {
    if (uploadedImage) {
      try {
        await deleteCloudinaryImage(uploadedImage.publicId);
      } catch (cleanupError) {
        console.error('Could not clean up an unused Cloudinary image:', cleanupError);
      }
    }
    return handleProductError('Could not create product', res, error);
  }
};

const updateProduct = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Product ID is invalid.' });
  }

  const { data, errors } = parseProductInput(req.body, true);
  if (errors.length) {
    return res.status(400).json({ message: 'Product data is invalid.', errors });
  }
  if (req.file && !isValidProductImage(req.file)) {
    return res.status(400).json({ message: 'Image contents do not match an allowed image format.' });
  }
  if (!Object.keys(data).length && !req.file) {
    return res.status(400).json({ message: 'Provide product fields or an image to update.' });
  }

  let uploadedImage;
  let previousImagePublicId;
  try {
    const product = await Product.findById(req.params.id).select('+imagePublicId');
    if (!product) return res.status(404).json({ message: 'Product not found.' });

    Object.assign(product, data);
    if (req.file) {
      previousImagePublicId = product.imagePublicId;
      uploadedImage = await uploadProductImage(req.file);
      product.imageURL = uploadedImage.url;
      product.imagePublicId = uploadedImage.publicId;
    }

    await product.save();
    if (previousImagePublicId) {
      try {
        await deleteCloudinaryImage(previousImagePublicId);
      } catch (cleanupError) {
        console.error('Could not delete the replaced Cloudinary image:', cleanupError);
      }
    }
    return res.json(product);
  } catch (error) {
    if (uploadedImage) {
      try {
        await deleteCloudinaryImage(uploadedImage.publicId);
      } catch (cleanupError) {
        console.error('Could not clean up an unused Cloudinary image:', cleanupError);
      }
    }
    return handleProductError('Could not update product', res, error);
  }
};

const deleteProduct = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Product ID is invalid.' });
  }

  try {
    const product = await Product.findById(req.params.id).select('+imagePublicId');
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    await product.deleteOne();
    if (product.imagePublicId) {
      try {
        await deleteCloudinaryImage(product.imagePublicId);
      } catch (cleanupError) {
        console.error('Could not delete the product Cloudinary image:', cleanupError);
      }
    }
    return res.json({ message: 'Product deleted.' });
  } catch (error) {
    return handleProductError('Could not delete product', res, error);
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  parseProductInput,
  parsePagination,
  isValidProductImage
};
