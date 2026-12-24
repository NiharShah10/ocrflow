import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import Sidebar from '../components/Sidebar';
import Header from '../components/Header';

import {
  fetchDocumentById,
  deleteDocumentById
} from '../services/documentApiService';

function DocumentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchDocumentById(id)
      .then((item) => {
        if (!cancelled) {
          setDocument(item);
          setError('');
          setCopied(false);
          setCopyError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Could not load document details.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleCopyText = async () => {
    if (!document?.extracted_text) return;

    try {
      setCopyError('');
      await navigator.clipboard.writeText(document.extracted_text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('Unable to copy text. Please select and copy it manually.');
    }
  };

  const handleDelete = async () => {
    if (!document) return;

    const confirmed = window.confirm(
      `Permanently delete "${document.file_name}"?\n\nThis will remove both the original image and its extracted text.`
    );

    if (!confirmed) return;

    try {
      setDeleting(true);
      setError('');
      await deleteDocumentById(document.id);
      navigate('/dashboard/history', {
        replace: true,
        state: { message: `Deleted "${document.file_name}" permanently.` }
      });
    } catch (err) {
      setError(err.message || 'Failed to delete document.');
      setDeleting(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-main">
        <Header />

        <div className="details-top-bar">
          <Link to="/dashboard/history" className="back-link">
            ← Back to Document History
          </Link>
        </div>

        {loading && (
          <div className="ocr-loading" role="status">
            <span className="ocr-spinner" aria-hidden="true" />
            <span>Loading document details...</span>
          </div>
        )}

        {!loading && error && (
          <div className="storage-error history-banner">
            {error}
          </div>
        )}

        {!loading && document && (
          <section className="document-details-card">
            <div className="document-details-header details-header-row">
              <div>
                <h1>{document.file_name}</h1>
                {document.created_at && (
                  <p>
                    Uploaded on {new Date(document.created_at).toLocaleString()}
                  </p>
                )}
              </div>

              <button
                type="button"
                className="delete-button"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Document'}
              </button>
            </div>

            <div className="document-details-grid">
              <div className="document-details-image-box">
                {document.signed_url ? (
                  <img
                    src={document.signed_url}
                    alt={document.file_name}
                    className="document-details-image"
                  />
                ) : (
                  <div className="document-image-unavailable">
                    Image preview is currently unavailable.
                  </div>
                )}
              </div>

              <div className="document-details-text-box">
                <div className="ocr-result-header">
                  <h4>Extracted Text</h4>
                  <button
                    type="button"
                    onClick={handleCopyText}
                    disabled={!document.extracted_text}
                  >
                    {copied ? 'Copied!' : 'Copy Text'}
                  </button>
                </div>

                {copyError && (
                  <div className="storage-error">
                    {copyError}
                  </div>
                )}

                {document.extracted_text ? (
                  <textarea
                    className="ocr-result-text"
                    value={document.extracted_text}
                    readOnly
                    rows={14}
                    aria-label="Complete extracted OCR text"
                  />
                ) : (
                  <p className="ocr-empty-text">
                    This image does not contain any readable text.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default DocumentDetails;
