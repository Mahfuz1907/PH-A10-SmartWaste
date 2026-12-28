const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    collectionRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'CollectionRequest' },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'BDT' },
    status: {
      type: String,
      enum: ['initiated', 'pending', 'paid', 'failed', 'cancelled', 'refunded'],
      default: 'initiated',
      index: true,
    },
    method: { type: String, default: 'sslcommerz' },
    transactionId: { type: String, unique: true, sparse: true, index: true },
    gatewayResponse: { type: mongoose.Schema.Types.Mixed },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
