import { useMemo, useState } from 'react';
import DocumentCard from '../components/DocumentCard.jsx';
import { useDocuments } from '../hooks/useDocuments.js';

const KNOWN_SOURCES = ['ICAR', 'IMD', 'PM-KISAN', 'PMFBY'];

function DocumentsLoading() {
  return (
    <div className="documents-loading" role="status" aria-live="polite">
      <p className="sources-loading__text">Loading documents…</p>
      <div className="document-grid" aria-hidden="true">
        <div className="document-card document-card--skeleton" />
        <div className="document-card document-card--skeleton" />
        <div className="document-card document-card--skeleton" />
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="banner banner--error" role="alert">
      <p className="banner__text">{message}</p>
      <div className="banner__actions">
        <button className="button button--primary button--small" type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  );
}

function SourcesPage() {
  const { documents, loading, error, reload } = useDocuments(true);
  const [sourceFilter, setSourceFilter] = useState('all');

  const sourceOptions = useMemo(() => {
    const present = new Set(documents.map((document) => document.sourceName).filter(Boolean));
    const extras = Array.from(present)
      .filter((source) => !KNOWN_SOURCES.includes(source))
      .sort();

    return [...KNOWN_SOURCES, ...extras];
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    if (sourceFilter === 'all') return documents;
    return documents.filter((document) => document.sourceName === sourceFilter);
  }, [documents, sourceFilter]);

  const showFilteredEmpty = !loading && !error && documents.length > 0 && filteredDocuments.length === 0;

  return (
    <section className="sources-page" aria-labelledby="sources-title">
      <header className="sources-page__header">
        <div>
          <p className="eyebrow">Knowledge base</p>
          <h1 id="sources-title">Sources</h1>
          <p className="sources-page__subtitle">Official agricultural documents indexed for the assistant.</p>
        </div>
      </header>

      <div className="sources-toolbar">
        <label className="source-filter">
          <span className="visually-hidden">Filter by source</span>
          <select value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)}>
            <option value="all">All sources</option>
            {sourceOptions.map((source) => (
              <option key={source} value={source}>{source}</option>
            ))}
          </select>
        </label>

        <button className="button button--neutral" type="button" onClick={reload} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {loading ? (
        <DocumentsLoading />
      ) : documents.length === 0 ? (
        error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : (
          <div className="empty-state">
            <h2>No documents are indexed yet</h2>
            <p>
              The knowledge base is empty. If documents were ingested before a backend restart,
              they may not appear because the vector store is in memory.
            </p>
            <button className="button button--primary" type="button" onClick={reload}>
              Refresh
            </button>
          </div>
        )
      ) : showFilteredEmpty ? (
        <div className="empty-state">
          <h2>No documents match this source</h2>
          <p>Try another source or show every indexed document.</p>
          <button className="button button--primary" type="button" onClick={() => setSourceFilter('all')}>
            Show all sources
          </button>
        </div>
      ) : (
        <>
          {error ? <ErrorState message={error.message} onRetry={reload} /> : null}
          <div className="document-grid">
            {filteredDocuments.map((document) => (
              <DocumentCard key={document.documentId} document={document} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export default SourcesPage;