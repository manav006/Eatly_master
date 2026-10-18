import { ApiError } from '../../utils/ApiError.js';
import { uploadSingle, MAX_UPLOAD_BYTES } from './upload.js';

export function runUpload(req, res, next) {
  uploadSingle(req, res, (err) => {
    if (!err) return next();

    if (err instanceof ApiError) return next(err);

    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(
        new ApiError(
          400,
          'FILE_TOO_LARGE',
          `That file is too big. Please upload a file smaller than ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB.`
        )
      );
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(
        new ApiError(400, 'INVALID_FILE_TYPE', 'Only JPG, PNG, WEBP or PDF files are allowed.')
      );
    }
    return next(new ApiError(400, 'UPLOAD_ERROR', err.message || 'The file could not be uploaded.'));
  });
}
