import { supabase } from './supabase';

const BUCKET_NAME = 'documents';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

const MIME_TO_EXTENSION = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

export const uploadImageToStorage = async (file, userId) => {
  if (!userId) {
    throw new Error('User is not authenticated');
  }

  if (!file) {
    throw new Error('Please select an image');
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Only JPG, PNG and WEBP images are allowed');
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Image size must be below 5 MB');
  }

  const extension = MIME_TO_EXTENSION[file.type];
  const uniqueFileName = `${crypto.randomUUID()}.${extension}`;
  const imagePath = `${userId}/${uniqueFileName}`;

  const { error: uploadError } = await supabase
    .storage
    .from(BUCKET_NAME)
    .upload(imagePath, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false
    });

  if (uploadError) {
    throw uploadError;
  }

  return {
    imagePath,
    fileName: file.name,
    fileType: file.type,
    fileSize: file.size
  };
};

export const removeImageFromStorage = async (imagePath) => {
  if (!imagePath) return;

  const { error } = await supabase
    .storage
    .from(BUCKET_NAME)
    .remove([imagePath]);

  if (error) {
    throw error;
  }
};

export const getSignedImageUrl = async (
  filePath,
  expiresIn = 3600
) => {
  if (!filePath) {
    throw new Error('Image path is required');
  }

  const { data, error } = await supabase
    .storage
    .from(BUCKET_NAME)
    .createSignedUrl(filePath, expiresIn);

  if (error) {
    throw error;
  }

  return data.signedUrl;
};
