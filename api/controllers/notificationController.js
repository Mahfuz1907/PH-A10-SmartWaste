// Notification controller — placeholder handlers (business logic comes later).

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Notification endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

const getMyNotifications = notImplemented;
const markAsRead = notImplemented;
const markAllAsRead = notImplemented;

module.exports = { getMyNotifications, markAsRead, markAllAsRead };
