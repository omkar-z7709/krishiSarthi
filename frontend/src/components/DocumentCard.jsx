const LANGUAGE_LABELS = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
};

function formatLanguage(language) {
  return LANGUAGE_LABELS[language] ?? language ?? 'Unknown';
}

function formatDate(value) {
  if (!value) return null;

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function DocumentCard({ document }) {
  const lastVerified = formatDate(document.lastVerifiedDate);

  return (
    <article className="document-card">
      <div className="document-card__top">
        <span className="source-badge">{document.sourceName ?? 'Unknown source'}</span>
      </div>

      <h2 className="document-card__title">
        {document.title ?? 'Untitled document'}
      </h2>

      <dl className="document-card__meta">
        <div>
          <dt>Language</dt>
          <dd>{formatLanguage(document.language)}</dd>
        </div>
        <div>
          <dt>Version</dt>
          <dd>{document.documentVersion ?? '—'}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{lastVerified ?? 'Not verified'}</dd>
        </div>
        <div>
          <dt>Chunks</dt>
          <dd>{document.chunkCount ?? 0}</dd>
        </div>
      </dl>

      {document.officialSourceUrl ? (
        <a
          className="button button--neutral document-card__link"
          href={document.officialSourceUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Official source
        </a>
      ) : (
        <p className="document-card__no-link">No official source link available.</p>
      )}
    </article>
  );
}

export default DocumentCard;