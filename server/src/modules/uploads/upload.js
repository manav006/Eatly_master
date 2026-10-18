import multer from 'multer';
import { env } from '../../config/env.js';

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const ALLOWED_EXT = /\.(jpe?g|png|webp|pdf)$/i;

export const MAX_UPLOAD_BYTES = env.maxUploadMb * 1024 * 1024;

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const mimeOk = ALLOWED_MIME.includes(file.mimetype);
  const extOk = ALLOWED_EXT.test(file.originalname || '');
  if (mimeOk && extOk) {
    cb(null, true);
  } else {
    cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
  }
}

export const uploadSingle = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
}).single('file');
