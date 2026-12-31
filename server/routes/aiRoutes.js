const express = require('express');
const aiController = require('../controllers/aiController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/chat', requireAuth, aiController.chat);
router.post('/classify-waste', requireAuth, aiController.classifyWaste);

module.exports = router;
