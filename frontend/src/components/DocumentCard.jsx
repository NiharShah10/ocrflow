import { Link } from 'react-router-dom';

function getTextPreview(text, maxLength = 140) {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();

  if (!cleaned) {
    return 'This image does not contain any readable text.';
  }

  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  return `${cleaned.slice(0, maxLength).trim()}...`;
}

function DocumentCard({ document, onDelete, deleting = false }) {
  const uploadDate = document.created_at
    ? new Date(document.created_at).toLocaleString()
    : '';

  return (
    <article className="document-card">
      <div className="document-thumb">
        {document.signed_url ? (
          <img
            src={document.signed_url}
            alt={document.file_name}
            loading="lazy"
          />
        ) : (
          <span className="document-thumb-placeholder" aria-hidden="true">
            🖼️
          </span>
        )}
      </div>

      <div className="document-card-body">
        <h3 className="document-card-title" title={document.file_name}>
          {document.file_name}
        </h3>

        {uploadDate && (
          <p className="document-card-date">
            {uploadDate}
          </p>
        )}

        <p className="document-card-preview">
          {getTextPreview(document.extracted_text)}
        </p>

        <div className="document-card-actions">
          <Link
            to={`/dashboard/documents/${document.id}`}
            className="document-details-link"
          >
            View Details
          </Link>

          {onDelete && (
            <button
              type="button"
              className="delete-button"
              onClick={() => onDelete(document)}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default DocumentCard;
