import UploadForm from '../components/UploadForm.jsx';

function UploadPage() {
  return (
    <section className="upload-page" aria-labelledby="upload-title">
      <header className="upload-page__header">
        <div>
          <p className="eyebrow">Knowledge base</p>
          <h1 id="upload-title">Upload document</h1>
          <p className="upload-page__subtitle">Add a PDF to the assistant knowledge base.</p>
        </div>
      </header>

      <UploadForm />

      <p className="upload-page__note">
        Supported sources: ICAR, IMD, PM-KISAN, and PMFBY. Files must be PDFs and no larger than 20 MB.
      </p>
    </section>
  );
}

export default UploadPage;