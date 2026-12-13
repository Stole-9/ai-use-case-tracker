import { supabase } from './supabase.js';

// The bucket enforces the same limits; checking here gives a clear message early.
export const IMAGE_BUCKET = 'screenshots';
export const IMAGE_TYPES = ['image/png', 'image/jpeg'];
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function imageError(file) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Choose a PNG or JPG image.';
  if (file.size > MAX_IMAGE_BYTES) return 'The image is larger than 2 MB.';
  return '';
}

export const imagePath = (userId, useCaseId) => `${userId}/${useCaseId}`;

// cacheControl 0: a replaced image must not be shown from the browser cache.
export function uploadImage(path, file) {
  return supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '0' });
}

// A new nonce each time skips cached copies: a replaced image keeps its name.
export function downloadImage(path) {
  return supabase.storage.from(IMAGE_BUCKET).download(path, { cacheNonce: String(Date.now()) });
}

export function removeImage(path) {
  return supabase.storage.from(IMAGE_BUCKET).remove([path]);
}
