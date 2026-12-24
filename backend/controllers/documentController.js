const {
  isValidUuid,
  listUserDocuments,
  getUserDocumentById,
  deleteUserDocument
} = require('../services/documentService');

async function getDocuments(req, res, next) {
  try {
    const rawSearch = req.query.search;
    if (rawSearch !== undefined && typeof rawSearch !== 'string') {
      return res.status(400).json({
        error: 'Search query must be a string.'
      });
    }

    if (typeof rawSearch === 'string' && rawSearch.length > 200) {
      return res.status(400).json({
        error: 'Search query must be 200 characters or fewer.'
      });
    }

    const rawSort = req.query.sort;
    if (rawSort !== undefined && rawSort !== 'asc' && rawSort !== 'desc') {
      return res.status(400).json({
        error: 'Sort parameter must be either "asc" or "desc".'
      });
    }

    const documents = await listUserDocuments(req.supabase, {
      userId: req.user.id,
      search: rawSearch || '',
      sort: rawSort || 'desc'
    });

    return res.status(200).json({ documents });
  } catch (err) {
    const listError = new Error('Failed to retrieve documents.');
    listError.statusCode = 500;
    console.error('[List Documents Error]', err?.message || err);
    return next(listError);
  }
}

async function getDocumentById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidUuid(id)) {
      return res.status(400).json({
        error: 'Invalid document ID.'
      });
    }

    const document = await getUserDocumentById(req.supabase, {
      userId: req.user.id,
      documentId: id.trim()
    });

    if (!document) {
      return res.status(404).json({
        error: 'Document not found.'
      });
    }

    return res.status(200).json({ document });
  } catch (err) {
    const fetchError = new Error('Failed to retrieve document details.');
    fetchError.statusCode = 500;
    console.error('[Get Document Error]', err?.message || err);
    return next(fetchError);
  }
}

async function deleteDocument(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidUuid(id)) {
      return res.status(400).json({
        error: 'Invalid document ID.'
      });
    }

    const deleted = await deleteUserDocument(req.supabase, {
      userId: req.user.id,
      documentId: id.trim()
    });

    if (!deleted) {
      return res.status(404).json({
        error: 'Document not found.'
      });
    }

    return res.status(200).json({
      message: 'Document deleted permanently.',
      id: deleted.id
    });
  } catch (err) {
    if (err?.statusCode) {
      return next(err);
    }

    const deleteError = new Error('Failed to delete document.');
    deleteError.statusCode = 500;
    console.error('[Delete Document Error]', err?.message || err);
    return next(deleteError);
  }
}

module.exports = {
  getDocuments,
  getDocumentById,
  deleteDocument
};
