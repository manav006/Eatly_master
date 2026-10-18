import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { uploadImage, uploadDocument } from './cloudinary.service.js';

export const uploadImageController = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'FILE_REQUIRED', 'Please choose a file to upload.');
  }
  const result = await uploadImage(req.file.buffer);
  res.status(201).json({ success: true, data: result, error: null, meta: null });
});

export const uploadDocumentController = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'FILE_REQUIRED', 'Please choose a file to upload.');
  }
  const result = await uploadDocument(req.file.buffer, req.file.originalname);
  res.status(201).json({ success: true, data: result, error: null, meta: null });
});
