import { isProduction } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({
    success: false,
    data: null,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
    meta: null,
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.name === 'DocumentNotFoundError' || err.name === 'VersionError') {
    return res.status(409).json({ success: false, data: null, meta: null,
      error: { code: 'CONCURRENT_CHANGE', message: 'This record has changed. Refresh and try again.' } });
  }
  const statusCode = err.statusCode || err.status || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error('[error]', err);
  }

  res.status(statusCode).json({
    success: false,
    data: null,
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: isServerError && isProduction ? 'Something went wrong' : err.message,
    },
    meta: null,
  });
}
