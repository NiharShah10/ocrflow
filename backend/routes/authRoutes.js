const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { getCurrentUser } = require('../controllers/authController');

const router = express.Router();

router.get('/me', requireAuth, getCurrentUser);

module.exports = router;
