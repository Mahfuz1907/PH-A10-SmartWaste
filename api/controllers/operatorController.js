// Operator controller — placeholder handlers (business logic comes later).

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Operator endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

const getOperators = notImplemented;
const getOperatorById = notImplemented;
const getOperatorRequests = notImplemented;
const updateOperatorStatus = notImplemented;
const updateRequestProgress = notImplemented;

module.exports = {
  getOperators,
  getOperatorById,
  getOperatorRequests,
  updateOperatorStatus,
  updateRequestProgress,
};
