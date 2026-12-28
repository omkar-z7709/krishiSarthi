import { apiRequest, ApiError } from './client.js';
import { mockDocuments } from './mock.js';

export async function listDocuments(activeOnly = true, signal) {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return mockDocuments.filter((document) => document.active === activeOnly);
  }

  const query = `?activeOnly=${activeOnly ? 'true' : 'false'}`;

  return apiRequest(`/api/v1/knowledge/documents${query}`, { signal });
}

export async function getDocument(id, signal) {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    const document = mockDocuments.find((item) => item.documentId === id);

    if (!document) {
      throw new ApiError('Document not found.', { status: 404 });
    }

    return document;
  }

  return apiRequest(`/api/v1/knowledge/documents/${encodeURIComponent(id)}`, { signal });
}

function normalizeUploadResult(data) {
  if (!data || typeof data !== 'object') return data;

  const document = data.document && typeof data.document === 'object' ? data.document : data;
  const rawChunks = data.chunksIndexed ?? document.chunkCount;
  const chunksIndexed = Number.isFinite(Number(rawChunks)) ? Number(rawChunks) : 0;

  return {
    ...document,
    deduplicated: data.deduplicated === true || data.deduplicated === 'true',
    chunksIndexed,
  };
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function uploadDocument(formData) {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    await wait(400);

    const title = String(formData.get('title') ?? '').trim();
    const sourceName = String(formData.get('sourceName') ?? '');
    const existing = mockDocuments.find(
      (document) => document.sourceName === sourceName
        && document.title.toLowerCase() === title.toLowerCase(),
    );

    if (existing) {
      return { ...existing, deduplicated: true, chunksIndexed: 0 };
    }

    return {
      documentId: `mock-upload-${Date.now()}`,
      title,
      sourceName,
      officialSourceUrl: String(formData.get('officialSourceUrl') ?? ''),
      category: String(formData.get('category') ?? ''),
      language: String(formData.get('language') ?? 'en'),
      publicationDate: String(formData.get('publicationDate') ?? ''),
      lastVerifiedDate: String(formData.get('lastVerifiedDate') ?? ''),
      documentVersion: String(formData.get('documentVersion') ?? ''),
      active: formData.get('active') === 'true',
      chunkCount: 12,
      chunksIndexed: 12,
      deduplicated: false,
    };
  }

  const data = await apiRequest('/api/v1/knowledge/documents', {
    method: 'POST',
    body: formData,
  });

  return normalizeUploadResult(data);
}