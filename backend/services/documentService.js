const BUCKET_NAME = 'documents';

const DOCUMENT_COLUMNS =
  'id, user_id, image_path, file_name, extracted_text, created_at';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEFAULT_SIGNED_URL_EXPIRY = 3600;

function isValidUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

function formatDocumentResponse(doc, signedUrl = null) {
  return {
    id: doc.id,
    file_name: doc.file_name,
    image_path: doc.image_path,
    extracted_text: doc.extracted_text || '',
    created_at: doc.created_at,
    signed_url: signedUrl
  };
}

async function attachSignedUrls(
  supabaseClient,
  documents,
  expiresIn = DEFAULT_SIGNED_URL_EXPIRY
) {
  if (!Array.isArray(documents) || documents.length === 0) {
    return [];
  }

  const paths = [
    ...new Set(documents.map((doc) => doc.image_path).filter(Boolean))
  ];

  const urlMap = new Map();

  if (paths.length > 0) {
    const { data, error } = await supabaseClient
      .storage
      .from(BUCKET_NAME)
      .createSignedUrls(paths, expiresIn);

    if (error) {
      console.error('[Signed URL Batch Error]', error.message);
    } else if (Array.isArray(data)) {
      for (const item of data) {
        if (!item?.error && item?.path && item?.signedUrl) {
          urlMap.set(item.path, item.signedUrl);
        }
      }
    }
  }

  return documents.map((doc) =>
    formatDocumentResponse(doc, urlMap.get(doc.image_path) || null)
  );
}

function normalizeSortOrder(rawSort) {
  return String(rawSort || '').toLowerCase() === 'asc' ? 'asc' : 'desc';
}

function normalizeSearchQuery(rawSearch) {
  if (typeof rawSearch !== 'string') {
    return '';
  }

  return rawSearch.trim().slice(0, 100);
}

function buildSearchFilter(term) {
  // Escape LIKE wildcards (\, %, _) first, then double-quoted PostgREST chars (\, ")
  const escapedForLike = term
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');

  const escapedForPostgrest = escapedForLike
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"');

  const pattern = `"%${escapedForPostgrest}%"`;
  return `file_name.ilike.${pattern},extracted_text.ilike.${pattern}`;
}

async function listUserDocuments(
  supabaseClient,
  { userId, search = '', sort = 'desc' }
) {
  const sortOrder = normalizeSortOrder(sort);
  const searchTerm = normalizeSearchQuery(search);

  let query = supabaseClient
    .from('documents')
    .select(DOCUMENT_COLUMNS)
    .eq('user_id', userId);

  if (searchTerm) {
    query = query.or(buildSearchFilter(searchTerm));
  }

  const { data, error } = await query.order('created_at', {
    ascending: sortOrder === 'asc'
  });

  if (error) {
    throw error;
  }

  return attachSignedUrls(supabaseClient, data || []);
}

async function deleteUserDocument(
  supabaseClient,
  { userId, documentId }
) {
  const { data: existing, error: fetchError } = await supabaseClient
    .from('documents')
    .select('id, image_path')
    .eq('id', documentId)
    .eq('user_id', userId)
    .maybeSingle();

  if (fetchError) {
    throw fetchError;
  }

  if (!existing) {
    return null;
  }

  // Delete from Storage first so a transient storage failure never leaves an orphan
  if (existing.image_path) {
    const { error: storageError } = await supabaseClient
      .storage
      .from(BUCKET_NAME)
      .remove([existing.image_path]);

    if (storageError) {
      const error = new Error(
        'Failed to delete image from storage. Document was not removed.'
      );
      error.statusCode = 500;
      console.error('[Delete Storage Error]', storageError.message);
      throw error;
    }
  }

  const { data: deleted, error: deleteError } = await supabaseClient
    .from('documents')
    .delete()
    .eq('id', documentId)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle();

  if (deleteError) {
    const error = new Error(
      'Image was deleted, but removing the database record failed.'
    );
    error.statusCode = 500;
    console.error('[Delete Document DB Error]', deleteError.message);
    throw error;
  }

  if (!deleted) {
    console.error(
      `[Delete Document Warning] No database row deleted for id=${documentId}`
    );
    return null;
  }

  return {
    id: deleted.id,
    image_path: existing.image_path
  };
}

async function getUserDocumentById(
  supabaseClient,
  { userId, documentId }
) {
  const { data, error } = await supabaseClient
    .from('documents')
    .select(DOCUMENT_COLUMNS)
    .eq('id', documentId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  const [withUrl] = await attachSignedUrls(supabaseClient, [data]);
  return withUrl;
}

function sanitizeFileName(rawFileName, fallbackName) {
  if (typeof rawFileName !== 'string') {
    return fallbackName;
  }

  const base = rawFileName
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .split(/[/\\]/)
    .pop()
    .trim();

  if (!base) {
    return fallbackName;
  }

  return base.slice(0, 255);
}

async function removeStorageObject(supabaseClient, imagePath) {
  const { error } = await supabaseClient
    .storage
    .from(BUCKET_NAME)
    .remove([imagePath]);

  if (error) {
    console.error('Storage cleanup failed:', error.message);
    return false;
  }

  return true;
}

async function findDocumentByImagePath(supabaseClient, { userId, imagePath }) {
  const { data, error } = await supabaseClient
    .from('documents')
    .select(DOCUMENT_COLUMNS)
    .eq('user_id', userId)
    .eq('image_path', imagePath)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

async function createDocumentRecord(
  supabaseClient,
  { userId, imagePath, fileName, extractedText }
) {
  const { data, error } = await supabaseClient
    .from('documents')
    .insert({
      user_id: userId,
      image_path: imagePath,
      file_name: fileName,
      extracted_text: typeof extractedText === 'string' ? extractedText : ''
    })
    .select(DOCUMENT_COLUMNS)
    .single();

  if (error) {
    // Roll back the uploaded image so failed DB inserts leave no orphan files
    const imageDeleted = await removeStorageObject(supabaseClient, imagePath);
    const dbError = new Error(
      imageDeleted
        ? 'Failed to save document metadata. Uploaded image was cleaned up.'
        : 'Failed to save document metadata.'
    );
    dbError.statusCode = 500;
    dbError.imageDeleted = imageDeleted;
    console.error('[Document Insert Error]', error.message);
    throw dbError;
  }

  return data;
}

module.exports = {
  BUCKET_NAME,
  DOCUMENT_COLUMNS,
  isValidUuid,
  normalizeSortOrder,
  normalizeSearchQuery,
  buildSearchFilter,
  formatDocumentResponse,
  attachSignedUrls,
  listUserDocuments,
  getUserDocumentById,
  deleteUserDocument,
  sanitizeFileName,
  removeStorageObject,
  findDocumentByImagePath,
  createDocumentRecord
};
