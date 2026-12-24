import { apiRequest } from './apiClient';

export const fetchDocuments = async ({ search = '', sort = 'desc' } = {}) => {
  const params = new URLSearchParams();

  if (search.trim()) {
    params.set('search', search.trim());
  }

  if (sort === 'asc' || sort === 'desc') {
    params.set('sort', sort);
  }

  const query = params.toString();
  const data = await apiRequest(`/api/documents${query ? `?${query}` : ''}`);
  return data.documents || [];
};

export const fetchDocumentById = async (documentId) => {
  if (!documentId) {
    throw new Error('Document ID is required.');
  }

  const data = await apiRequest(
    `/api/documents/${encodeURIComponent(documentId)}`
  );
  return data.document;
};

export const deleteDocumentById = async (documentId) => {
  if (!documentId) {
    throw new Error('Document ID is required.');
  }

  return apiRequest(
    `/api/documents/${encodeURIComponent(documentId)}`,
    {
      method: 'DELETE'
    }
  );
};
