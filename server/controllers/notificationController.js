import mongoose from "mongoose";

import Notification from "../models/Notification.js";

function handleNotificationError(error, res, next) {
  if (error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid ${error.path || "id"}: ${error.value}`,
    });
  }
  if (error?.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
  return next(error);
}

export async function getMyNotifications(req, res, next) {
  try {
    const filter = { user: req.user.id };
    if (req.query.unreadOnly === "true") filter.isRead = false;

    const notifications = await Notification.find(filter)
      .populate("request", "requestNumber status paymentStatus")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount: notifications.filter((n) => !n.isRead).length,
      data: notifications,
    });
  } catch (error) {
    return handleNotificationError(error, res, next);
  }
}

export async function markAsRead(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification id",
      });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      data: notification,
    });
  } catch (error) {
    return handleNotificationError(error, res, next);
  }
}

export async function markAllAsRead(req, res, next) {
  try {
    const result = await Notification.updateMany(
      { user: req.user.id, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      data: { modifiedCount: result.modifiedCount },
    });
  } catch (error) {
    return handleNotificationError(error, res, next);
  }
}
