import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import DocumentCard from '../components/DocumentCard';

import {
  fetchDocuments,
  deleteDocumentById
} from '../services/documentApiService';

function DocumentHistory() {
  const location = useLocation();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState(
    () => location.state?.message || ''
  );

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');
  const [deletingId, setDeletingId] = useState('');

  // Debounce search queries so we don't hit the API on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;

    fetchDocuments({ search: debouncedSearch, sort: sortOrder })
      .then((items) => {
        if (!cancelled) {
          setDocuments(items);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Could not load document history.');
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
  }, [debouncedSearch, sortOrder]);

  const refreshDocuments = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const items = await fetchDocuments({
        search: debouncedSearch,
        sort: sortOrder
      });
      setDocuments(items);
    } catch (err) {
      setError(err.message || 'Could not load document history.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sortOrder]);

  const handleSearchChange = (e) => {
    setSearchInput(e.target.value);
    setLoading(true);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setLoading(true);
  };

  const handleSortChange = (e) => {
    setSortOrder(e.target.value);
    setLoading(true);
  };

  const handleDeleteDocument = async (doc) => {
    const confirmed = window.confirm(
      `Permanently delete "${doc.file_name}"?\n\nThis will remove both the original image and its extracted text.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(doc.id);
      setError('');
      setSuccessMessage('');

      await deleteDocumentById(doc.id);

      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      setSuccessMessage(`Deleted "${doc.file_name}" permanently.`);
    } catch (err) {
      setError(err.message || 'Failed to delete document.');
    } finally {
      setDeletingId('');
    }
  };

  const hasActiveSearch = Boolean(debouncedSearch);

  return (
    <div className="dashboard-layout">
      <Sidebar />

      <main className="dashboard-main">
        <Header />

        <section className="history-header">
          <div>
            <h1>Document History</h1>
            <p>Search, sort, view, and manage your saved OCR documents.</p>
          </div>

          <Link to="/dashboard" className="primary-link-button">
            + Upload New
          </Link>
        </section>

        <section className="history-toolbar" aria-label="Search and sort documents">
          <div className="search-input-wrap">
            <input
              type="search"
              value={searchInput}
              onChange={handleSearchChange}
              placeholder="Search by file name or extracted text..."
              aria-label="Search documents by file name or extracted text"
            />
            {searchInput && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={handleClearSearch}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <select
            className="sort-select"
            value={sortOrder}
            onChange={handleSortChange}
            aria-label="Sort documents by upload date"
          >
            <option value="desc">Newest First</option>
            <option value="asc">Oldest First</option>
          </select>
        </section>

        {successMessage && (
          <div className="storage-success history-banner">
            {successMessage}
          </div>
        )}

        {!loading && !error && (
          <p className="history-meta">
            {documents.length === 1
              ? '1 document'
              : `${documents.length} documents`}
            {hasActiveSearch ? ` matching "${debouncedSearch}"` : ''}
          </p>
        )}

        {loading && (
          <div className="ocr-loading" role="status">
            <span className="ocr-spinner" aria-hidden="true" />
            <span>Loading your documents...</span>
          </div>
        )}

        {!loading && error && (
          <div className="storage-error history-error-box">
            <span>{error}</span>
            <button
              type="button"
              onClick={refreshDocuments}
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && documents.length === 0 && (
          <section className="recent-section">
            <div className="empty-state">
              <div className="empty-icon">
                {hasActiveSearch ? '🔍' : '📂'}
              </div>
              <h3>
                {hasActiveSearch
                  ? 'No matching documents'
                  : 'No documents yet'}
              </h3>
              <p>
                {hasActiveSearch
                  ? 'Try a different keyword or clear your search filter.'
                  : 'Upload or capture an image from the dashboard to get started.'}
              </p>
              {hasActiveSearch ? (
                <button
                  type="button"
                  className="secondary-action-button empty-cta"
                  onClick={handleClearSearch}
                >
                  Clear Search
                </button>
              ) : (
                <Link to="/dashboard" className="primary-link-button empty-cta">
                  Upload First Document
                </Link>
              )}
            </div>
          </section>
        )}

        {!loading && !error && documents.length > 0 && (
          <section className="documents-list" aria-label="Uploaded documents">
            {documents.map((doc) => (
              <DocumentCard
                key={doc.id}
                document={doc}
                onDelete={handleDeleteDocument}
                deleting={deletingId === doc.id}
              />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}

export default DocumentHistory;
