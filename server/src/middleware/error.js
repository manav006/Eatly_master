import { logger } from '../utils/logger.js';
import { captureException } from '../monitoring/sentry.js';

export function notFound(req, res) {
  res.status(404).json({
    success: false,
    data: null,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
    meta: req.id ? { requestId: req.id } : null,
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.name === 'DocumentNotFoundError' || err.name === 'VersionError') {
    return res.status(409).json({
      success: false,
      data: null,
      meta: req.id ? { requestId: req.id } : null,
      error: {
        code: 'CONCURRENT_CHANGE',
        message: 'This record has changed. Refresh and try again.',
      },
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isServerError = statusCode >= 500;
  // Read at call time so tests can exercise production behaviour.
  const production = process.env.NODE_ENV === 'production';

  if (isServerError) {
    logger.error('[error] Unhandled request error', {
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      error: err,
    });
    captureException(err, { requestId: req.id, path: req.originalUrl });
  }

  const code =
    typeof err.code === 'string' && err.code
      ? err.code
      : isServerError
        ? 'INTERNAL_SERVER_ERROR'
        : 'REQUEST_ERROR';

  res.status(statusCode).json({
    success: false,
    data: null,
    error: {
      code,
      // Never leak internals or stack traces for 5xx responses in production.
      message: isServerError && production ? 'Something went wrong' : err.message,
    },
    meta: req.id ? { requestId: req.id } : null,
  });
}
