const express = require("express");
const {protect} = require('../middleware/authmiddleware');
const {admin} = require('../middleware/adminmiddleware');
const {getProducts, getProductById, createProduct, updateProduct, deleteProduct} = require('../controller/productcontroller');
const multer = require('multer');

const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter(req, file, callback) {
        if (!allowedImageTypes.has(file.mimetype)) {
            return callback(new Error('Only JPEG, PNG, and WebP images are allowed.'));
        }
        return callback(null, true);
    }
});

function uploadProductImage(req, res, next) {
    upload.single('image')(req, res, (error) => {
        if (!error) return next();
        if (error instanceof multer.MulterError) {
            const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
            return res.status(status).json({
                message: status === 413
                    ? 'Product images must be 5 MB or smaller.'
                    : 'Product image upload is invalid.'
            });
        }
        if (error.message === 'Only JPEG, PNG, and WebP images are allowed.') {
            return res.status(400).json({ message: error.message });
        }
        return next(error);
    });
}

const router = express.Router();

router.route('/').get(getProducts).post(protect, admin, uploadProductImage, createProduct);
router.route('/:id')
    .get(getProductById)
    .put(protect, admin, uploadProductImage, updateProduct)
    .delete(protect, admin, deleteProduct);

module.exports = router;
