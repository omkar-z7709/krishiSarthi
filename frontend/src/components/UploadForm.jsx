import { useRef, useState } from 'react';
import { ApiError } from '../api/client.js';
import { uploadDocument } from '../api/knowledge.js';

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const SOURCES = ['ICAR', 'IMD', 'PM-KISAN', 'PMFBY'];
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'mr', label: 'मराठी' },
];
const FIELD_NAMES = new Set([
  'file',
  'title',
  'sourceName',
  'officialSourceUrl',
  'category',
  'language',
  'publicationDate',
  'lastVerifiedDate',
  'documentVersion',
  'documentId',
  'active',
]);

function createInitialValues() {
  return {
    title: '',
    sourceName: '',
    officialSourceUrl: '',
    category: '',
    language: 'en',
    publicationDate: '',
    lastVerifiedDate: '',
    documentVersion: '',
    documentId: '',
    active: true,
    file: null,
  };
}

function formatFileSize(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateFile(file) {
  if (!file) return 'Choose a PDF file to upload.';
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return 'Only PDF files are allowed.';
  }
  if (file.size > MAX_FILE_SIZE) return 'The file exceeds the 20 MB limit.';
  return null;
}

function validate(values) {
  const errors = {};
  const fileError = validateFile(values.file);

  if (fileError) errors.file = fileError;

  if (!values.title.trim()) errors.title = 'Title is required.';

  if (!values.sourceName) {
    errors.sourceName = 'Choose a source.';
  }

  if (!values.officialSourceUrl.trim()) {
    errors.officialSourceUrl = 'Official source URL is required.';
  } else {
    try {
      const url = new URL(values.officialSourceUrl.trim());
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error('Invalid URL protocol');
      }
    } catch {
      errors.officialSourceUrl = 'Enter a valid http:// or https:// URL.';
    }
  }

  if (!values.category.trim()) errors.category = 'Category is required.';

  if (!LANGUAGES.some((language) => language.value === values.language)) {
    errors.language = 'Choose a language.';
  }

  if (!values.publicationDate) {
    errors.publicationDate = 'Publication date is required.';
  } else if (!isDate(values.publicationDate)) {
    errors.publicationDate = 'Enter a valid publication date.';
  }

  if (!values.lastVerifiedDate) {
    errors.lastVerifiedDate = 'Last verified date is required.';
  } else if (!isDate(values.lastVerifiedDate)) {
    errors.lastVerifiedDate = 'Enter a valid last verified date.';
  } else if (values.publicationDate && values.lastVerifiedDate < values.publicationDate) {
    errors.lastVerifiedDate = 'Last verified cannot be before the publication date.';
  }

  if (!values.documentVersion.trim()) errors.documentVersion = 'Document version is required.';

  return errors;
}

function toMessage(value) {
  return Array.isArray(value) ? value.map(String).join(' ') : String(value);
}

function splitFieldErrors(fieldErrors) {
  const errors = {};
  const general = [];

  for (const [key, value] of Object.entries(fieldErrors ?? {})) {
    const message = toMessage(value);
    if (FIELD_NAMES.has(key)) errors[key] = message;
    else general.push(message);
  }

  return { errors, general: general.join(' ') };
}

function UploadForm() {
  const formRef = useRef(null);
  const fileInputRef = useRef(null);
  const [values, setValues] = useState(createInitialValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [phase, setPhase] = useState('idle');
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const locked = phase === 'success' || phase === 'duplicate';

  const updateField = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
    setGeneralError('');
  };

  const handleChange = (event) => {
    const { name, type, value, checked } = event.target;
    updateField(name, type === 'checkbox' ? checked : value);
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    const fileError = validateFile(file);

    setValues((current) => ({ ...current, file }));
    setFieldErrors((current) => {
      const next = { ...current };
      if (fileError) next.file = fileError;
      else delete next.file;
      return next;
    });
    setGeneralError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const errors = validate(values);
    setFieldErrors(errors);
    setGeneralError('');

    if (Object.keys(errors).length > 0) {
      const firstError = Object.keys(errors)[0];
      if (firstError === 'file') fileInputRef.current?.focus();
      else formRef.current?.querySelector(`#${firstError}`)?.focus();
      return;
    }

    const payload = new FormData();
    payload.append('file', values.file);
    payload.append('title', values.title.trim());
    payload.append('sourceName', values.sourceName);
    payload.append('officialSourceUrl', values.officialSourceUrl.trim());
    payload.append('category', values.category.trim());
    payload.append('language', values.language);
    payload.append('publicationDate', values.publicationDate);
    payload.append('lastVerifiedDate', values.lastVerifiedDate);
    payload.append('documentVersion', values.documentVersion.trim());
    payload.append('active', String(values.active));

    if (values.documentId.trim()) {
      payload.append('documentId', values.documentId.trim());
    }

    setSubmitting(true);
    setPhase('idle');
    setResult(null);

    try {
      const data = await uploadDocument(payload);

      if (data?.deduplicated) {
        setPhase('duplicate');
      } else {
        setPhase('success');
      }
      setResult(data);
      setFieldErrors({});
      setGeneralError('');
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 413) {
          setFieldErrors((current) => ({
            ...current,
            file: 'The file exceeds the 20 MB limit. Choose a smaller PDF.',
          }));
          setGeneralError('');
          return;
        }

        const { errors, general } = splitFieldErrors(error.fieldErrors);
        setFieldErrors(errors);
        setGeneralError(general || (Object.keys(errors).length === 0 ? error.message : ''));
        return;
      }

      setGeneralError('Unable to upload. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setValues(createInitialValues());
    setFieldErrors({});
    setGeneralError('');
    setPhase('idle');
    setResult(null);
    setSubmitting(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.focus();
    }
  };

  const errorId = (name) => `${name}-error`;

  return (
    <form className="upload-form" ref={formRef} onSubmit={handleSubmit} noValidate>
      {submitting && (
        <div
          className="upload-progress"
          role="progressbar"
          aria-label="Uploading document"
          aria-valuetext="Uploading document"
        />
      )}

      {(phase === 'success' || phase === 'duplicate') && (
        <div className={`banner banner--${phase === 'success' ? 'success' : 'warning'}`} role="status">
          <p className="banner__text">
            {phase === 'duplicate'
              ? 'This document appears to be a duplicate and was skipped.'
              : 'Document uploaded successfully.'}
            <br />
            {result?.title ?? values.title} · {result?.sourceName ?? values.sourceName}
            {phase === 'success' && Number.isFinite(result?.chunksIndexed) && result.chunksIndexed > 0
              ? ` · ${result.chunksIndexed} chunk${result.chunksIndexed === 1 ? '' : 's'} indexed`
              : ''}
          </p>
          <div className="banner__actions">
            <button className="button button--neutral button--small" type="button" onClick={reset}>
              Upload another document
            </button>
          </div>
        </div>
      )}

      {generalError && (
        <div className="banner banner--error" role="alert">
          <p className="banner__text">{generalError}</p>
        </div>
      )}

      <div className="upload-field upload-field--file">
        <span className="upload-field__label">
          Document file <span className="required-mark" aria-hidden="true">*</span>
        </span>
        <label className="upload-drop">
          <input
            ref={fileInputRef}
            className="visually-hidden"
            id="document-file"
            name="file"
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleFileChange}
            disabled={submitting || locked}
            aria-label="Document file"
            aria-invalid={fieldErrors.file ? 'true' : undefined}
            aria-describedby={fieldErrors.file ? errorId('file') : 'file-hint'}
          />
          <span className="upload-drop__button">
            {values.file ? 'Choose another PDF' : 'Choose PDF'}
          </span>
          <span className="upload-drop__hint" id="file-hint">PDF up to 20 MB</span>
        </label>
        {values.file && (
          <p className="upload-file__meta">
            {values.file.name} · {formatFileSize(values.file.size)}
          </p>
        )}
        {fieldErrors.file && (
          <p className="field__error" id={errorId('file')} role="alert">
            {fieldErrors.file}
          </p>
        )}
      </div>

      <div className="upload-grid">
        <div className="upload-field upload-field--full">
          <label htmlFor="title">
            Title <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="title"
            name="title"
            type="text"
            value={values.title}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-invalid={fieldErrors.title ? 'true' : undefined}
            aria-describedby={fieldErrors.title ? errorId('title') : undefined}
          />
          {fieldErrors.title && (
            <p className="field__error" id={errorId('title')} role="alert">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="upload-field">
          <label htmlFor="sourceName">
            Source <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <select
            id="sourceName"
            name="sourceName"
            value={values.sourceName}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-invalid={fieldErrors.sourceName ? 'true' : undefined}
            aria-describedby={fieldErrors.sourceName ? errorId('sourceName') : undefined}
          >
            <option value="">Select a source</option>
            {SOURCES.map((source) => (
              <option key={source} value={source}>{source}</option>
            ))}
          </select>
          {fieldErrors.sourceName && (
            <p className="field__error" id={errorId('sourceName')} role="alert">
              {fieldErrors.sourceName}
            </p>
          )}
        </div>

        <div className="upload-field">
          <label htmlFor="language">
            Language <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <select
            id="language"
            name="language"
            value={values.language}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-invalid={fieldErrors.language ? 'true' : undefined}
            aria-describedby={fieldErrors.language ? errorId('language') : undefined}
          >
            {LANGUAGES.map((language) => (
              <option key={language.value} value={language.value}>{language.label}</option>
            ))}
          </select>
          {fieldErrors.language && (
            <p className="field__error" id={errorId('language')} role="alert">
              {fieldErrors.language}
            </p>
          )}
        </div>

        <div className="upload-field upload-field--full">
          <label htmlFor="officialSourceUrl">
            Official source URL <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="officialSourceUrl"
            name="officialSourceUrl"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={values.officialSourceUrl}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-invalid={fieldErrors.officialSourceUrl ? 'true' : undefined}
            aria-describedby={fieldErrors.officialSourceUrl ? errorId('officialSourceUrl') : undefined}
          />
          {fieldErrors.officialSourceUrl && (
            <p className="field__error" id={errorId('officialSourceUrl')} role="alert">
              {fieldErrors.officialSourceUrl}
            </p>
          )}
        </div>

        <div className="upload-field">
          <label htmlFor="category">
            Category <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="category"
            name="category"
            type="text"
            placeholder="e.g., Weather"
            value={values.category}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-invalid={fieldErrors.category ? 'true' : undefined}
            aria-describedby={fieldErrors.category ? errorId('category') : undefined}
          />
          {fieldErrors.category && (
            <p className="field__error" id={errorId('category')} role="alert">
              {fieldErrors.category}
            </p>
          )}
        </div>

        <div className="upload-field">
          <label htmlFor="documentVersion">
            Document version <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="documentVersion"
            name="documentVersion"
            type="text"
            placeholder="e.g., 1.0"
            value={values.documentVersion}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-invalid={fieldErrors.documentVersion ? 'true' : undefined}
            aria-describedby={fieldErrors.documentVersion ? errorId('documentVersion') : undefined}
          />
          {fieldErrors.documentVersion && (
            <p className="field__error" id={errorId('documentVersion')} role="alert">
              {fieldErrors.documentVersion}
            </p>
          )}
        </div>

        <div className="upload-field">
          <label htmlFor="publicationDate">
            Publication date <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="publicationDate"
            name="publicationDate"
            type="date"
            value={values.publicationDate}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-invalid={fieldErrors.publicationDate ? 'true' : undefined}
            aria-describedby={fieldErrors.publicationDate ? errorId('publicationDate') : undefined}
          />
          {fieldErrors.publicationDate && (
            <p className="field__error" id={errorId('publicationDate')} role="alert">
              {fieldErrors.publicationDate}
            </p>
          )}
        </div>

        <div className="upload-field">
          <label htmlFor="lastVerifiedDate">
            Last verified date <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="lastVerifiedDate"
            name="lastVerifiedDate"
            type="date"
            value={values.lastVerifiedDate}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-invalid={fieldErrors.lastVerifiedDate ? 'true' : undefined}
            aria-describedby={fieldErrors.lastVerifiedDate ? errorId('lastVerifiedDate') : undefined}
          />
          {fieldErrors.lastVerifiedDate && (
            <p className="field__error" id={errorId('lastVerifiedDate')} role="alert">
              {fieldErrors.lastVerifiedDate}
            </p>
          )}
        </div>

        <div className="upload-field upload-field--full">
          <label htmlFor="documentId">Document ID (optional)</label>
          <input
            id="documentId"
            name="documentId"
            type="text"
            placeholder="Leave blank to create a new document"
            value={values.documentId}
            onChange={handleChange}
            disabled={submitting || locked}
            aria-describedby="document-id-hint"
          />
          <p className="field__hint" id="document-id-hint">
            Only fill this in when re-uploading to an existing document.
          </p>
        </div>

        <div className="upload-field upload-field--full upload-checkbox">
          <label className="upload-checkbox__label" htmlFor="active">
            <input
              id="active"
              name="active"
              type="checkbox"
              checked={values.active}
              onChange={handleChange}
              disabled={submitting || locked}
              aria-invalid={fieldErrors.active ? 'true' : undefined}
              aria-describedby={fieldErrors.active ? errorId('active') : 'active-hint'}
            />
            <span>Active</span>
          </label>
          <p className="field__hint" id="active-hint">
            Include this document in search results.
          </p>
          {fieldErrors.active && (
            <p className="field__error" id={errorId('active')} role="alert">
              {fieldErrors.active}
            </p>
          )}
        </div>
      </div>

      <div className="upload-actions">
        <button className="button button--primary" type="submit" disabled={submitting || locked}>
          {submitting ? 'Uploading…' : locked ? 'Upload complete' : 'Upload document'}
        </button>
        <p className="upload-actions__hint">
          Fields marked * are required. PDF up to 20 MB.
        </p>
      </div>
    </form>
  );
}

export default UploadForm;