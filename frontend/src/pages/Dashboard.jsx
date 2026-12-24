import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import StatCard from '../components/StatCard';
import ImageUpload from '../components/ImageUpload';
import DocumentCard from '../components/DocumentCard';

import {
  uploadImageToStorage,
  removeImageFromStorage,
  getSignedImageUrl
} from '../services/storageService';
import { extractTextWithOcr } from '../services/ocrService';
import {
  fetchDocuments,
  deleteDocumentById
} from '../services/documentApiService';

function Dashboard() {

  const { user } = useAuth();

  const [selectedImage, setSelectedImage] = useState(null);

  const [processing, setProcessing] = useState(false);

  const [processingStage, setProcessingStage] = useState('');

  const [successMessage, setSuccessMessage] = useState('');

  const [errorMessage, setErrorMessage] = useState('');

  const [pendingUpload, setPendingUpload] = useState(null);

  const [savedDocument, setSavedDocument] = useState(null);

  const [signedUrl, setSignedUrl] = useState('');

  const [previewError, setPreviewError] = useState('');

  const [uploadResetKey, setUploadResetKey] = useState(0);

  const [ocrResult, setOcrResult] = useState(null);

  const [ocrError, setOcrError] = useState('');

  const [copied, setCopied] = useState(false);

  const [documents, setDocuments] = useState([]);

  const [historyLoading, setHistoryLoading] = useState(true);

  const [historyError, setHistoryError] = useState('');

  const [deletingId, setDeletingId] = useState('');

  const refreshDocuments = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');

    try {
      const items = await fetchDocuments();
      setDocuments(items);
    } catch (err) {
      setHistoryError(err.message || 'Could not load recent documents.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchDocuments()
      .then((items) => {
        if (!cancelled) {
          setDocuments(items);
          setHistoryError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setHistoryError(err.message || 'Could not load recent documents.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const resetResults = () => {
    setSuccessMessage('');
    setErrorMessage('');
    setPendingUpload(null);
    setSavedDocument(null);
    setSignedUrl('');
    setPreviewError('');
    setOcrResult(null);
    setOcrError('');
    setCopied(false);
  };

  const handleImageSelect = (file) => {
    setSelectedImage(file);
    resetResults();
  };

  const runOcrAndSave = async (uploadInfo) => {
    setProcessingStage(
      'Extracting text with Tesseract.js and saving document...'
    );
    setOcrError('');

    try {
      const response = await extractTextWithOcr({
        imagePath: uploadInfo.imagePath,
        fileName: uploadInfo.fileName,
        language: 'eng'
      });

      setSavedDocument(response.document);
      setOcrResult(response.ocr);
      setPendingUpload(null);
      setSuccessMessage(
        response.alreadyExisted
          ? 'This document was already processed and saved.'
          : response.ocr?.text
            ? 'Image uploaded, text extracted, and document saved!'
            : 'Image uploaded and saved. No readable text was detected in this image.'
      );
      await refreshDocuments();
    } catch (error) {
      console.error('OCR/save error:', error);

      if (error.imageDeleted) {
        setPendingUpload(null);
        setSignedUrl('');
        setPreviewError('');
        setErrorMessage(
          error.message || 'Saving document failed. Please try uploading again.'
        );
      } else {
        setOcrError(
          error.message || 'OCR processing failed. You can retry or discard the upload.'
        );
      }
    }
  };

  const handleUploadAndExtract = async () => {
    if (!user?.id) {
      setErrorMessage('You must be logged in to upload an image');
      return;
    }

    if (!selectedImage) {
      setErrorMessage('Please select an image first');
      return;
    }

    try {
      setProcessing(true);
      setProcessingStage('Uploading image to private storage...');
      resetResults();

      const uploadInfo = await uploadImageToStorage(
        selectedImage,
        user.id
      );

      setPendingUpload(uploadInfo);
      setSelectedImage(null);
      setUploadResetKey((prev) => prev + 1);

      try {
        const url = await getSignedImageUrl(uploadInfo.imagePath);
        setSignedUrl(url);
      } catch (urlError) {
        console.error('Signed URL error:', urlError);
        setPreviewError(
          'Image was uploaded, but the preview URL could not be generated.'
        );
      }

      await runOcrAndSave(uploadInfo);
    } catch (error) {
      console.error('Upload error:', error);
      setErrorMessage(
        error.message || 'Image upload failed'
      );
    } finally {
      setProcessing(false);
      setProcessingStage('');
    }
  };

  const handleRetryOcr = async () => {
    if (!pendingUpload) return;

    try {
      setProcessing(true);
      setSuccessMessage('');
      setErrorMessage('');
      await runOcrAndSave(pendingUpload);
    } finally {
      setProcessing(false);
      setProcessingStage('');
    }
  };

  const handleDiscardUpload = async () => {
    if (!pendingUpload) return;

    try {
      setProcessing(true);
      setProcessingStage('Removing temporary upload...');
      await removeImageFromStorage(pendingUpload.imagePath);
      resetResults();
    } catch (error) {
      console.error('Discard upload error:', error);
      setErrorMessage(
        'Could not remove the uploaded image from storage. Please try again.'
      );
    } finally {
      setProcessing(false);
      setProcessingStage('');
    }
  };

  const handleDeleteDocument = async (doc) => {
    const confirmed = window.confirm(
      `Permanently delete "${doc.file_name}"?\n\nThis will remove both the original image and its extracted text.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(doc.id);
      setHistoryError('');
      await deleteDocumentById(doc.id);

      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));

      if (savedDocument?.id === doc.id) {
        resetResults();
      }
    } catch (err) {
      setHistoryError(err.message || 'Failed to delete document.');
    } finally {
      setDeletingId('');
    }
  };

  const handleCopyText = async () => {
    if (!ocrResult?.text) return;

    try {
      await navigator.clipboard.writeText(ocrResult.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setOcrError('Unable to copy text. Please select and copy it manually.');
    }
  };

  const activeDocument = savedDocument || pendingUpload;
  const activeFileName = savedDocument?.file_name || pendingUpload?.fileName;
  const recentDocuments = documents.slice(0, 4);
  const ocrConversionsCount = documents.filter(
    (doc) => doc.extracted_text && doc.extracted_text.trim().length > 0
  ).length;

  return (

    <div className="dashboard-layout">

      <Sidebar />

      <main className="dashboard-main">

        <Header />

        <section className="welcome-section">

          <h1>
            Welcome back, {user?.email?.split('@')[0]}!
          </h1>

          <p>
            Upload an image and let OCR extract all readable text.
          </p>

        </section>

        <section className="stats-grid">

          <StatCard
            title="Total Documents"
            value={String(documents.length)}
            icon="📄"
            description="Documents uploaded"
          />

          <StatCard
            title="Processed Images"
            value={String(documents.length)}
            icon="🖼️"
            description="Images scanned"
          />

          <StatCard
            title="OCR Conversions"
            value={String(ocrConversionsCount)}
            icon="🔍"
            description="With extracted text"
          />

        </section>

        <section className="upload-section">

          <ImageUpload
            key={uploadResetKey}
            onImageSelect={handleImageSelect}
          />

          {selectedImage && (

            <div className="storage-upload-action">

              <p>
                Selected: {selectedImage.name}
              </p>

              <button
                type="button"
                onClick={handleUploadAndExtract}
                disabled={processing}
              >

                {processing
                  ? 'Processing...'
                  : 'Upload & Extract Text'}

              </button>

            </div>

          )}

          {processing && processingStage && (

            <div className="ocr-loading" role="status">
              <span className="ocr-spinner" aria-hidden="true" />
              <span>{processingStage}</span>
            </div>

          )}

          {successMessage && (

            <div className="storage-success">
              {successMessage}
            </div>

          )}

          {errorMessage && (

            <div className="storage-error">
              {errorMessage}
            </div>

          )}

          {activeDocument && (

            <div className="uploaded-document">

              {pendingUpload && !savedDocument && (
                <h3>Uploaded Image (Not Saved Yet)</h3>
              )}

              {signedUrl && (

                <div className="uploaded-document-preview">

                  <img
                    src={signedUrl}
                    alt={activeFileName || 'Uploaded document'}
                  />

                </div>

              )}

              {previewError && (

                <p className="signed-url-note">
                  {previewError}
                </p>

              )}

              {ocrError && (

                <div className="storage-error">
                  {ocrError}
                </div>

              )}

              {pendingUpload && !processing && (

                <div className="ocr-actions ocr-retry-actions">

                  <button
                    type="button"
                    onClick={handleRetryOcr}
                  >
                    Retry OCR & Save
                  </button>

                  <button
                    type="button"
                    className="secondary-button"
                    onClick={handleDiscardUpload}
                  >
                    Discard Upload
                  </button>

                </div>

              )}

              {ocrResult && (

                <div className="ocr-result-card">

                  <div className="ocr-result-header">

                    <div>
                      <h4>Extracted Text</h4>
                      <span>
                        {ocrResult.text && ocrResult.confidence !== null
                          ? `Confidence: ${ocrResult.confidence}% · `
                          : ''}
                        {ocrResult.provider === 'gemini'
                          ? 'Engine: Gemini Vision · '
                          : ocrResult.provider === 'tesseract'
                            ? 'Engine: Tesseract.js · '
                            : ''}
                        Language: {ocrResult.language.toUpperCase()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyText}
                      disabled={!ocrResult.text}
                    >
                      {copied ? 'Copied!' : 'Copy Text'}
                    </button>

                  </div>

                  {ocrResult.text ? (

                    <textarea
                      className="ocr-result-text"
                      value={ocrResult.text}
                      readOnly
                      rows={8}
                      aria-label="Extracted OCR text"
                    />

                  ) : (

                    <p className="ocr-empty-text">
                      This image does not contain any readable text.
                    </p>

                  )}

                </div>

              )}

            </div>

          )}

        </section>

        <section className="recent-section">

          <div className="recent-section-header">
            <h2>Recent Documents</h2>
            {documents.length > 0 && (
              <Link to="/dashboard/history" className="view-all-link">
                View All
              </Link>
            )}
          </div>

          {historyLoading && (
            <div className="ocr-loading" role="status">
              <span className="ocr-spinner" aria-hidden="true" />
              <span>Loading recent documents...</span>
            </div>
          )}

          {!historyLoading && historyError && (
            <div className="storage-error history-error-box">
              <span>{historyError}</span>
              <button
                type="button"
                onClick={refreshDocuments}
              >
                Retry
              </button>
            </div>
          )}

          {!historyLoading && !historyError && recentDocuments.length === 0 && (
            <div className="empty-state">

              <div className="empty-icon">📂</div>

              <h3>No documents saved yet</h3>

              <p>
                Upload or capture an image above to build your document history.
              </p>

            </div>
          )}

          {!historyLoading && !historyError && recentDocuments.length > 0 && (
            <div className="documents-list">
              {recentDocuments.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  document={doc}
                  onDelete={handleDeleteDocument}
                  deleting={deletingId === doc.id}
                />
              ))}
            </div>
          )}

        </section>

      </main>

    </div>

  );

}

export default Dashboard;
