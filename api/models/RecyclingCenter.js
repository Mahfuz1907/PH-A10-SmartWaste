const mongoose = require('mongoose');

const recyclingCenterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    area: { type: mongoose.Schema.Types.ObjectId, ref: 'Area' },
    contactEmail: { type: String, lowercase: true, trim: true },
    contactPhone: { type: String, trim: true },
    acceptedCategories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    capacityKg: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.RecyclingCenter ||
  mongoose.model('RecyclingCenter', recyclingCenterSchema);
