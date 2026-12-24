const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  getDocuments,
  getDocumentById,
  deleteDocument
} = require('../controllers/documentController');

const router = express.Router();

router.get('/', requireAuth, getDocuments);
router.get('/:id', requireAuth, getDocumentById);
router.delete('/:id', requireAuth, deleteDocument);

module.exports = router;
