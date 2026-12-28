const express = require('express');
const categoryController = require('../controllers/categoryController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Public reads
router.get('/', categoryController.getCategories);
router.get('/:id', categoryController.getCategoryById);

// Admin-only writes
router.post('/', requireAuth, requireRole('admin'), categoryController.createCategory);
router.put('/:id', requireAuth, requireRole('admin'), categoryController.updateCategory);
router.delete('/:id', requireAuth, requireRole('admin'), categoryController.deleteCategory);

module.exports = router;
