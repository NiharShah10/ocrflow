const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { processOcr } = require('../controllers/ocrController');

const router = express.Router();

router.post('/', requireAuth, processOcr);

module.exports = router;
