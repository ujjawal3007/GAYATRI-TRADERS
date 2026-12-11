const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name: {type: String, required: true, trim: true, maxlength: 100},
    description: {type: String, required: true, trim: true, maxlength: 2000},
    price: {type: Number, required: true, min: 0},
    category: {type: String, required: true, trim: true, maxlength: 80},
    stock: {
        type: Number,
        required: true,
        min: 0,
        validate: {
            validator: Number.isInteger,
            message: 'Stock must be a whole number.'
        }
    },
    imageURL: {type: String, default: '', trim: true},
    imagePublicId: {type: String, default: '', trim: true, select: false},
    createdAt: {type: Date, default: Date.now},
    rating: {type: Number, default: 0},
    numReviews: {type: Number, default: 0}
});

productSchema.index({ createdAt: -1, _id: -1 });
productSchema.set('toJSON', {
    transform(document, product) {
        delete product.imagePublicId;
        return product;
    }
});

const Product = mongoose.model('Product', productSchema);

module.exports = Product;