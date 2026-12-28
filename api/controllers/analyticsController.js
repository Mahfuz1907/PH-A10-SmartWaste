// Analytics controller (admin) — placeholder handlers (business logic comes later).

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Analytics endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

const getOverview = notImplemented;
const getRequestStats = notImplemented;
const getRevenueStats = notImplemented;

module.exports = { getOverview, getRequestStats, getRevenueStats };
