const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: { type: String, default: 'info', index: true },
    link: { type: String },
    isRead: { type: Boolean, default: false, index: true },
    relatedRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'CollectionRequest' },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
