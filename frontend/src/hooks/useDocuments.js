import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client.js';
import { listDocuments } from '../api/knowledge.js';

export function useDocuments(activeOnly = true) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    listDocuments(activeOnly, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setDocuments(Array.isArray(data) ? data : []);
      })
      .catch((requestError) => {
        if (requestError?.name === 'AbortError') return;
        if (controller.signal.aborted) return;

        setError(requestError instanceof ApiError
          ? requestError
          : new ApiError('Unable to load documents.', { status: 0 }));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [activeOnly, reloadKey]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }, []);

  return { documents, loading, error, reload };
}