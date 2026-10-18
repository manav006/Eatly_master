import { v2 as cloudinary } from 'cloudinary';
import { env, cloudinaryConfigured } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

if (cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });
}

function ensureConfigured() {
  if (!cloudinaryConfigured) {
    throw new ApiError(
      503,
      'UPLOAD_NOT_CONFIGURED',
      'Image uploads are not set up yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to server/.env.'
    );
  }
}

function uploadStream(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      return resolve(result);
    });
    stream.end(buffer);
  });
}

export async function uploadImage(buffer, folder = 'eatly/restaurants') {
  ensureConfigured();
  const result = await uploadStream(buffer, { folder, resource_type: 'image' });
  return { url: result.secure_url, publicId: result.public_id, format: result.format };
}

export async function uploadDocument(buffer, filename = 'document', folder = 'eatly/kyc') {
  ensureConfigured();
  const result = await uploadStream(buffer, {
    folder,
    resource_type: 'auto',
    type: 'authenticated',
    use_filename: true,
    unique_filename: true,
    filename_override: filename,
  });
  return { publicId: result.public_id, format: result.format, resourceType: result.resource_type };
}

export function documentSignedUrl(publicId, format, resourceType = 'image', expiresInSeconds = 600) {
  if (!publicId || !cloudinaryConfigured) return '';
  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: resourceType,
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
  });
}
