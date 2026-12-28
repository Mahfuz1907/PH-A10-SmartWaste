// Category controller — placeholder handlers (business logic comes later).

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Category endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

const getCategories = notImplemented;
const getCategoryById = notImplemented;
const createCategory = notImplemented;
const updateCategory = notImplemented;
const deleteCategory = notImplemented;

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
