const mongoose = require('mongoose');

const REQUEST_STATUSES = [
  'pending',
  'accepted',
  'operator_assigned',
  'picked_up',
  'delivered_to_center',
  'recycled',
  'completed',
  'cancelled',
  'rejected',
];

const collectionRequestSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    operator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    area: { type: mongoose.Schema.Types.ObjectId, ref: 'Area' },
    recyclingCenter: { type: mongoose.Schema.Types.ObjectId, ref: 'RecyclingCenter' },
    status: { type: String, enum: REQUEST_STATUSES, default: 'pending', index: true },
    weightKg: { type: Number, default: 0, min: 0 },
    pickupAddress: { type: String, trim: true },
    scheduledAt: { type: Date },
    estimatedPrice: { type: Number, default: 0, min: 0 },
    finalPrice: { type: Number, min: 0 },
    notes: { type: String, default: '' },
    images: [{ type: String }],
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.CollectionRequest ||
  mongoose.model('CollectionRequest', collectionRequestSchema);
module.exports.REQUEST_STATUSES = REQUEST_STATUSES;
