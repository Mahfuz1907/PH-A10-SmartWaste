// Area controller — placeholder handlers (business logic comes later).

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Area endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

const getAreas = notImplemented;
const getAreaById = notImplemented;
const createArea = notImplemented;
const updateArea = notImplemented;
const deleteArea = notImplemented;

module.exports = { getAreas, getAreaById, createArea, updateArea, deleteArea };
