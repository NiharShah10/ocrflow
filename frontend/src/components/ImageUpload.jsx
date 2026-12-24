import { useEffect, useRef, useState } from 'react';

function ImageUpload({ onImageSelect }) {

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const previewUrlRef = useRef(null);

  // Stop camera when leaving or changing mode
  const stopCamera = () => {

    if (streamRef.current) {

      streamRef.current.getTracks().forEach(track => {
        track.stop();
      });

      streamRef.current = null;

    }

    setCameraActive(false);

  };

  useEffect(() => {

    if (cameraActive && videoRef.current && streamRef.current) {

    videoRef.current.srcObject = streamRef.current;

  }

    }, [cameraActive]);


  useEffect(() => {

    return () => {

      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => {
          track.stop();
        });
      }

      if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }

    };

  }, []);

  // Validate and select image
  const handleFile = (file) => {

    setError('');

    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {

      setError('Please select JPG, PNG or WEBP image.');

      return;

    }

    if (file.size > 5 * 1024 * 1024) {

      setError('Image size must be less than 5 MB.');

      return;

    }

    setSelectedFile(file);

    if (previewUrlRef.current) {
             URL.revokeObjectURL(previewUrlRef.current);
        }

    const imageUrl = URL.createObjectURL(file);

    previewUrlRef.current = imageUrl;

    setPreview(imageUrl);
  };

  // Gallery upload
  const handleGallery = (e) => {

    const file = e.target.files?.[0];

    handleFile(file);

    e.target.value = '';

  };

  // Open live camera
  const openCamera = async () => {

    setCameraError('');
    setError('');

    if (!navigator.mediaDevices?.getUserMedia) {

      setCameraError(
        'Camera access requires HTTPS or localhost and a supported browser.'
      );

      return;

    }

    try {

      const stream =
        await navigator.mediaDevices.getUserMedia({

          video: {
            facingMode: { ideal: 'environment' }
          },

          audio: false

        });

      streamRef.current = stream;

      setCameraActive(true);

      // Video element is rendered after state update
      requestAnimationFrame(() => {

        if (videoRef.current) {

          videoRef.current.srcObject = stream;

        }

      });

    } catch (err) {

      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied. Please allow camera access in your browser settings.'
        );
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setCameraError(
          'No camera was found on this device. Please upload an image instead.'
        );
      } else if (err?.name === 'NotReadableError' || err?.name === 'TrackStartError') {
        setCameraError(
          'Camera is currently in use by another app. Close it and try again.'
        );
      } else {
        setCameraError(
          'Unable to access camera. Please check camera permissions.'
        );
      }

    }

  };

  // Capture image
  const captureImage = () => {

    const video = videoRef.current;

    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');

    canvas.width = video.videoWidth;

    canvas.height = video.videoHeight;

    const context = canvas.getContext('2d');

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    canvas.toBlob((blob) => {

      if (!blob) {

        setError('Unable to capture image.');

        return;

      }

      const file = new File(
        [blob],
        `capture-${Date.now()}.jpg`,
        {
          type: 'image/jpeg'
        }
      );

      handleFile(file);

      stopCamera();

    }, 'image/jpeg', 0.9);

  };

  // Remove selected image
  const removeImage = () => {

    if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
    }
    setPreview('');

    setSelectedFile(null);

    setError('');

    onImageSelect(null);

  };

  return (

    <div className="image-upload-container">

      <div className="image-upload-header">

        <h2>Add Your Document</h2>

        <p>
          Upload an image or capture one using your camera.
        </p>

      </div>

      {!selectedFile && !cameraActive && (

        <div className="upload-options-grid">

          {/* Gallery */}

          <div className="upload-option">

            <div className="upload-option-icon">
              📁
            </div>

            <h3>Upload from Device</h3>

            <p>
              Choose an existing image from your gallery or computer.
            </p>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
            >
              Browse Images
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleGallery}
              hidden
            />

          </div>

          {/* Camera */}

          <div className="upload-option">

            <div className="upload-option-icon">
              📷
            </div>

            <h3>Capture Image</h3>

            <p>
              Use your device camera to capture a document.
            </p>

            <button
              type="button"
              onClick={openCamera}
            >
              Open Camera
            </button>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={handleGallery}
            />

          </div>

        </div>

      )}

      {/* Live Camera */}

      {cameraActive && (

        <div className="camera-container">

          <h3>Camera Preview</h3>

          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
          />

          <div className="camera-actions">

            <button
              type="button"
              onClick={captureImage}
            >
              Capture Photo
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={stopCamera}
            >
              Cancel
            </button>

          </div>

        </div>

      )}

      {/* Image Preview */}

      {selectedFile && preview && (

        <div className="selected-image-container">

          <h3>Image Preview</h3>

          <img
            src={preview}
            alt="Selected document preview"
            className="selected-image"
          />

          <div className="selected-image-info">

            <p>
              <strong>File:</strong> {selectedFile.name}
            </p>

            <p>
              <strong>Size:</strong> {
                (selectedFile.size / 1024).toFixed(2)
              } KB
            </p>

          </div>

          <div className="preview-actions">

            <button
              type="button"
              onClick={() => onImageSelect(selectedFile)}
            >
              Continue
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={removeImage}
            >
              Remove Image
            </button>

          </div>

        </div>

      )}

      {error && (
        <p className="upload-error">{error}</p>
      )}

      {cameraError && (
        <p className="upload-error">{cameraError}</p>
      )}

    </div>

  );

}

export default ImageUpload;