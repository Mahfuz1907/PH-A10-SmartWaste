const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    role: {
      type: String,
      enum: ['customer', 'operator', 'admin'],
      default: 'customer',
      index: true,
    },
    phone: { type: String, trim: true },
    avatarUrl: { type: String },
    area: { type: mongoose.Schema.Types.ObjectId, ref: 'Area' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
