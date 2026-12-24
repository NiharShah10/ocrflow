const {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  isSupportedLanguage,
  detectImageType,
  extractTextFromImage
} = require('../services/ocrService');
const {
  BUCKET_NAME,
  sanitizeFileName,
  findDocumentByImagePath,
  createDocumentRecord
} = require('../services/documentService');

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const SAFE_STORAGE_FILE_RE = /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i;

function validateImagePath(rawPath, userId) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) {
    return {
      valid: false,
      statusCode: 400,
      error: 'imagePath is required.'
    };
  }

  const imagePath = rawPath.trim();

  if (
    imagePath.includes('..') ||
    imagePath.includes('\\') ||
    imagePath.includes('\0')
  ) {
    return {
      valid: false,
      statusCode: 400,
      error: 'Invalid image path.'
    };
  }

  const prefix = `${userId}/`;
  if (!imagePath.startsWith(prefix)) {
    return {
      valid: false,
      statusCode: 403,
      error: 'You do not have permission to process this image.'
    };
  }

  const fileName = imagePath.slice(prefix.length);
  if (fileName.includes('/') || !SAFE_STORAGE_FILE_RE.test(fileName)) {
    return {
      valid: false,
      statusCode: 400,
      error: 'Invalid image file name in storage path.'
    };
  }

  return { valid: true, imagePath, storageFileName: fileName };
}

async function processOcr(req, res, next) {
  try {
    if (
      !req.body ||
      typeof req.body !== 'object' ||
      Array.isArray(req.body)
    ) {
      return res.status(400).json({
        error: 'Request body must be a valid JSON object.'
      });
    }

    const {
      imagePath: rawPath,
      fileName: rawFileName,
      language = DEFAULT_LANGUAGE
    } = req.body;

    if (!isSupportedLanguage(language)) {
      return res.status(400).json({
        error: `Unsupported OCR language. Supported: ${Object.keys(SUPPORTED_LANGUAGES).join(', ')}.`
      });
    }

    const pathCheck = validateImagePath(rawPath, req.user.id);
    if (!pathCheck.valid) {
      return res.status(pathCheck.statusCode).json({
        error: pathCheck.error
      });
    }

    const fileName = sanitizeFileName(
      rawFileName,
      pathCheck.storageFileName
    );

    // Idempotency: if this image was already saved for the user, return it
    const existingDocument = await findDocumentByImagePath(req.supabase, {
      userId: req.user.id,
      imagePath: pathCheck.imagePath
    });

    if (existingDocument) {
      return res.status(200).json({
        document: existingDocument,
        ocr: {
          text: existingDocument.extracted_text || '',
          confidence: null,
          language
        },
        alreadyExisted: true
      });
    }

    // Download using the user-scoped Supabase client so Storage RLS is enforced
    const { data: blob, error: downloadError } = await req.supabase
      .storage
      .from(BUCKET_NAME)
      .download(pathCheck.imagePath);

    if (downloadError || !blob) {
      return res.status(404).json({
        error: 'Image not found in storage.'
      });
    }

    if (blob.size <= 0) {
      return res.status(400).json({
        error: 'Stored image file is empty.'
      });
    }

    if (blob.size > MAX_FILE_SIZE_BYTES) {
      return res.status(413).json({
        error: 'Image exceeds the 5 MB processing limit.'
      });
    }

    const imageBuffer = Buffer.from(await blob.arrayBuffer());
    const detectedType = detectImageType(imageBuffer);

    if (!detectedType) {
      return res.status(400).json({
        error: 'Invalid or unsupported image file. Only JPG, PNG, and WEBP are allowed.'
      });
    }

    const result = await extractTextFromImage(imageBuffer, language, {
      mimeType: detectedType
    });

    const document = await createDocumentRecord(req.supabase, {
      userId: req.user.id,
      imagePath: pathCheck.imagePath,
      fileName,
      extractedText: result.text
    });

    return res.status(201).json({
      document,
      ocr: {
        text: result.text,
        confidence: result.confidence,
        noTextDetected: result.noTextDetected,
        language: result.language,
        provider: result.provider
      },
      alreadyExisted: false
    });
  } catch (err) {
    if (err?.statusCode) {
      return next(err);
    }

    const ocrError = new Error(
      'OCR processing failed. Please try a clearer image.'
    );
    ocrError.statusCode = 500;
    console.error('[OCR Error]', err?.message || err);
    return next(ocrError);
  }
}

module.exports = {
  processOcr
};
