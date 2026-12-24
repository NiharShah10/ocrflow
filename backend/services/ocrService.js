const fs = require('fs');
const os = require('os');
const path = require('path');
const { createWorker, OEM } = require('tesseract.js');
const {
  isGeminiConfigured,
  extractTextWithGemini
} = require('./geminiOcrService');

const DEFAULT_LANGUAGE = 'eng';

// Extend this map to enable additional Tesseract language packs (e.g. hin, spa, fra)
const SUPPORTED_LANGUAGES = Object.freeze({
  eng: 'English'
});

const CACHE_PATH =
  process.env.TESSERACT_CACHE_PATH?.trim() ||
  path.join(os.tmpdir(), 'ocr-tesseract-cache');

let WORKER_PATH;
try {
  WORKER_PATH = require.resolve('tesseract.js/src/worker-script/node/index.js');
} catch {
  WORKER_PATH = undefined;
}

const OCR_TIMEOUT_MS =
  Number.parseInt(process.env.OCR_TIMEOUT_MS, 10) || 45000;

const MIN_PAGE_CONFIDENCE =
  Number.parseFloat(process.env.OCR_MIN_CONFIDENCE) || 60;

const MIN_WORD_CONFIDENCE = 60;

const MIN_KEEP_AVG_CONFIDENCE = 72;

const MIN_KEEP_WORD_RATIO = 0.4;

function getAlphaNumCore(text) {
  return (text || '').replace(/[^a-zA-Z0-9]/g, '');
}

function hasReadableText(text, minAlphaNum = 2, minRatio = 0.35) {
  const compact = (text || '').replace(/\s+/g, '');
  if (!compact) return false;

  const alphaNumCount = getAlphaNumCore(compact).length;
  if (alphaNumCount < minAlphaNum) return false;

  return alphaNumCount / compact.length >= minRatio;
}

function extractLinesFromBlocks(blocks) {
  if (!Array.isArray(blocks)) return [];

  const lines = [];

  for (const block of blocks) {
    for (const paragraph of block?.paragraphs || []) {
      for (const line of paragraph?.lines || []) {
        if (Array.isArray(line?.words) && line.words.length > 0) {
          lines.push(line.words);
        }
      }
    }
  }

  return lines;
}

function filterExtractedText(data) {
  const rawText = typeof data?.text === 'string' ? data.text.trim() : '';
  const confidence =
    typeof data?.confidence === 'number' && Number.isFinite(data.confidence)
      ? Math.round(data.confidence * 100) / 100
      : null;

  if (!rawText) {
    return { text: '', confidence, noTextDetected: true };
  }

  // High-confidence page: keep layout, drop pure symbol/noise lines
  if (confidence !== null && confidence >= MIN_PAGE_CONFIDENCE) {
    const cleanedText = rawText
      .split(/\r?\n/)
      .map((line) => line.trimEnd())
      .filter((line) => {
        const trimmed = line.trim();
        return !trimmed || getAlphaNumCore(trimmed).length >= 1;
      })
      .join('\n')
      .trim();

    if (!hasReadableText(cleanedText)) {
      return { text: '', confidence, noTextDetected: true };
    }

    return { text: cleanedText, confidence, noTextDetected: false };
  }

  // Borderline or low-confidence page: filter noise strictly using word confidences
  const rawLines = extractLinesFromBlocks(data?.blocks);

  if (rawLines.length === 0) {
    return { text: '', confidence, noTextDetected: true };
  }

  let totalRawWords = 0;
  const keptWordConfidences = [];
  const keptMeaningfulWords = [];
  const keptLines = [];

  for (const words of rawLines) {
    const lineTokens = [];
    let meaningfulInLine = 0;

    for (const word of words) {
      const token = typeof word?.text === 'string' ? word.text.trim() : '';
      if (!token) continue;

      totalRawWords += 1;
      const wordConf =
        typeof word?.confidence === 'number' ? word.confidence : 0;
      const core = getAlphaNumCore(token);

      if (wordConf < MIN_WORD_CONFIDENCE) {
        continue;
      }

      const isMeaningfulWord =
        core.length >= 2 || (core.length === 1 && wordConf >= 80);

      if (isMeaningfulWord) {
        lineTokens.push(token);
        meaningfulInLine += 1;
        keptWordConfidences.push(wordConf);
        keptMeaningfulWords.push(core);
      } else if (core.length === 0 && lineTokens.length > 0) {
        // Allow separators like "|" inside an otherwise meaningful line
        lineTokens.push(token);
      }
    }

    const joined = lineTokens.join(' ').trim();
    if (meaningfulInLine > 0 && hasReadableText(joined, 2, 0.45)) {
      keptLines.push(joined);
    }
  }

  if (keptLines.length === 0 || keptMeaningfulWords.length === 0) {
    return { text: '', confidence, noTextDetected: true };
  }

  const avgKeptConfidence =
    keptWordConfidences.reduce((sum, val) => sum + val, 0) /
    keptWordConfidences.length;
  const keptRatio =
    totalRawWords > 0 ? keptMeaningfulWords.length / totalRawWords : 0;

  const isSingleClearLabel =
    keptMeaningfulWords.length === 1 &&
    keptMeaningfulWords[0].length >= 3 &&
    avgKeptConfidence >= 85;

  const isClearSparseText =
    keptMeaningfulWords.length >= 2 && avgKeptConfidence >= 78;

  const isReliableText =
    isSingleClearLabel ||
    isClearSparseText ||
    (keptRatio >= MIN_KEEP_WORD_RATIO &&
      avgKeptConfidence >= MIN_KEEP_AVG_CONFIDENCE);

  if (!isReliableText) {
    return { text: '', confidence, noTextDetected: true };
  }

  const filteredText = keptLines.join('\n').trim();
  if (!hasReadableText(filteredText)) {
    return { text: '', confidence, noTextDetected: true };
  }

  return { text: filteredText, confidence, noTextDetected: false };
}

function isSupportedLanguage(language) {
  return (
    typeof language === 'string' &&
    Object.prototype.hasOwnProperty.call(SUPPORTED_LANGUAGES, language)
  );
}

function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

async function runTesseractOcr(imageBuffer, language) {
  fs.mkdirSync(CACHE_PATH, { recursive: true });

  let worker;
  let timedOut = false;
  let timeoutId;

  const runOcr = (async () => {
    const workerOptions = {
      cachePath: CACHE_PATH,
      ...(WORKER_PATH ? { workerPath: WORKER_PATH } : {})
    };

    const createdWorker = await createWorker(
      language,
      OEM.LSTM_ONLY,
      workerOptions
    );

    if (timedOut) {
      await createdWorker.terminate().catch(() => {});
      return null;
    }

    worker = createdWorker;

    const { data } = await worker.recognize(
      imageBuffer,
      {},
      { text: true, blocks: true }
    );

    const filtered = filterExtractedText(data);

    return {
      text: filtered.text,
      confidence: filtered.confidence,
      noTextDetected: filtered.noTextDetected,
      language,
      provider: 'tesseract'
    };
  })();

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      timedOut = true;
      const timeoutError = new Error(
        'OCR processing timed out. Please try a smaller or clearer image.'
      );
      timeoutError.statusCode = 504;
      reject(timeoutError);
    }, OCR_TIMEOUT_MS);
  });

  try {
    return await Promise.race([runOcr, timeoutPromise]);
  } finally {
    clearTimeout(timeoutId);
    if (worker) {
      await worker.terminate().catch(() => {});
    }
    // Prevent unhandled rejection if runOcr fails after timeout wins the race
    runOcr.catch(() => {});
  }
}

async function extractTextFromImage(
  imageBuffer,
  language = DEFAULT_LANGUAGE,
  { mimeType = 'image/jpeg' } = {}
) {
  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    const error = new Error('Image data is empty or invalid.');
    error.statusCode = 400;
    throw error;
  }

  if (!isSupportedLanguage(language)) {
    const error = new Error(
      `Unsupported OCR language "${language}". Supported languages: ${Object.keys(SUPPORTED_LANGUAGES).join(', ')}.`
    );
    error.statusCode = 400;
    throw error;
  }

  // Primary engine: Tesseract.js (best for printed text, stays local/private)
  const tesseractResult = await runTesseractOcr(imageBuffer, language);

  if (!tesseractResult.noTextDetected) {
    return tesseractResult;
  }

  // Fallback engine: Gemini Vision (handles handwriting, lined paper & confirms no text)
  if (!isGeminiConfigured()) {
    return tesseractResult;
  }

  try {
    return await extractTextWithGemini(imageBuffer, mimeType, language);
  } catch (err) {
    console.error(
      '[Gemini OCR Fallback Error]',
      err?.message || err
    );
    return tesseractResult;
  }
}

module.exports = {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  isSupportedLanguage,
  detectImageType,
  filterExtractedText,
  extractTextFromImage
};
