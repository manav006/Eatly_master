import { env } from '../config/env.js';
import { maskPhone } from '../utils/logger.js';

let sentry = null;

// Remove personal data before an event leaves the server.
export function scrubSentryEvent(event) {
  if (!event) return event;
  if (event.request) {
    delete event.request.data;
    delete event.request.cookies;
    if (event.request.headers) {
      for (const key of Object.keys(event.request.headers)) {
        if (/authorization|cookie|token|otp|secret/i.test(key)) delete event.request.headers[key];
      }
    }
  }
  delete event.user;
  if (event.message) event.message = maskPhone(event.message);
  for (const exception of event.exception?.values || []) {
    if (exception.value) exception.value = maskPhone(exception.value);
  }
  return event;
}

// Optional: does nothing unless SENTRY_DSN is set.
export async function initSentry() {
  if (!env.sentryDsn) return null;
  const Sentry = await import('@sentry/node');
  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.nodeEnv,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
    beforeSend: scrubSentryEvent,
  });
  sentry = Sentry;
  return Sentry;
}

export function captureException(error, context = {}) {
  if (!sentry) return;
  sentry.withScope((scope) => {
    if (context.requestId) scope.setTag('requestId', context.requestId);
    if (context.path) scope.setTag('path', context.path);
    sentry.captureException(error);
  });
}
