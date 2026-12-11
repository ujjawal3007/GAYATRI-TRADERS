const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  items: [
    {
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      name: { type: String, required: true, trim: true, maxlength: 120 },
      weight: { type: Number, required: true, min: 1 },
      quantity: {
        type: Number,
        required: true,
        min: 1,
        validate: { validator: Number.isInteger, message: 'Quantity must be a whole number.' }
      },
      ratePerKg: { type: Number, min: 0 },
      price: { type: Number, required: true, min: 0 },
      totalPrice: { type: Number, min: 0 }
    }
  ],
  customerEmail: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  totalAmount: { type: Number, required: true, min: 0 },
  address: {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 15 },
    street: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, required: true, trim: true, maxlength: 12 },
    country: { type: String, default: 'India' }
  },
  paymentMethod: {
    type: String,
    enum: ['COD', 'ONLINE'],
    default: 'COD'
  },
  paymentId: { type: String, default: null, trim: true, maxlength: 128 },
  razorpayOrderId: { type: String, index: true, sparse: true },
  paymentStatus: {
    type: String,
    enum: ['paid', 'pending', 'failed'],
    default: 'pending'
  },
  status: {
    type: String,
    enum: ['pending', 'shipped', 'delivered', 'cancelled'],
    default: 'pending'
  }
}, { timestamps: true });

orderSchema.index({ createdAt: -1, _id: -1 });
orderSchema.index({ paymentStatus: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
