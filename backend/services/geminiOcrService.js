const DEFAULT_GEMINI_MODEL = 'gemini-flash-lite-latest';
const GEMINI_TIMEOUT_MS =
  Number.parseInt(process.env.GEMINI_OCR_TIMEOUT_MS, 10) || 25000;
const NO_TEXT_SENTINEL = 'NO_TEXT_FOUND';

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return { apiKey, model };
}

function isGeminiConfigured() {
  return Boolean(getGeminiConfig().apiKey);
}

function buildOcrPrompt(language) {
  const langNote =
    language === 'eng'
      ? 'The expected language is primarily English.'
      : `The expected language code is "${language}".`;

  return [
    'Transcribe ALL readable printed or handwritten text from this image verbatim, preserving line breaks.',
    langNote,
    'Do not add explanations, commentary, labels, or markdown formatting.',
    `If the image contains no readable text at all (for example, scenery, people, or objects with no writing), reply with exactly: ${NO_TEXT_SENTINEL}`
  ].join(' ');
}

function normalizeGeminiOutput(rawText) {
  const cleaned = (rawText || '').trim();

  if (
    !cleaned ||
    new RegExp(`^["'\`\\s]*${NO_TEXT_SENTINEL}[.!\\s"'\`]*$`, 'i').test(cleaned)
  ) {
    return '';
  }

  return cleaned;
}

async function extractTextWithGemini(
  imageBuffer,
  mimeType = 'image/jpeg',
  language = 'eng'
) {
  const { apiKey, model } = getGeminiConfig();

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: buildOcrPrompt(language) },
              {
                inlineData: {
                  mimeType,
                  data: imageBuffer.toString('base64')
                }
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0
        }
      })
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      const apiMsg =
        payload?.error?.message || `HTTP ${response.status}`;
      throw new Error(`Gemini Vision API error: ${apiMsg}`);
    }

    const parts = payload?.candidates?.[0]?.content?.parts || [];
    const combinedText = parts
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('');

    const text = normalizeGeminiOutput(combinedText);

    return {
      text,
      confidence: null,
      noTextDetected: text.length === 0,
      language,
      provider: 'gemini'
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

module.exports = {
  isGeminiConfigured,
  normalizeGeminiOutput,
  extractTextWithGemini
};
