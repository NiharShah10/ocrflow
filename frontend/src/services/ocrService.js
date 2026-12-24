import { apiRequest } from './apiClient';

const OCR_REQUEST_TIMEOUT_MS = 55000;

export const extractTextWithOcr = async ({
  imagePath,
  fileName,
  language = 'eng'
}) => {
  if (!imagePath) {
    throw new Error('Image path is required for OCR.');
  }

  return apiRequest('/api/ocr', {
    method: 'POST',
    timeoutMs: OCR_REQUEST_TIMEOUT_MS,
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      imagePath,
      fileName,
      language
    })
  });
};
