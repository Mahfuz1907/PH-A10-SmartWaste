// Collection-request controller — placeholder handlers (business logic comes later).

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Collection-request endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

const getRequests = notImplemented;
const getRequestById = notImplemented;
const createRequest = notImplemented;
const updateRequestStatus = notImplemented;
const assignOperator = notImplemented;
const cancelRequest = notImplemented;

module.exports = {
  getRequests,
  getRequestById,
  createRequest,
  updateRequestStatus,
  assignOperator,
  cancelRequest,
};
