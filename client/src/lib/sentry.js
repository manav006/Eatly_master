// Optional Sentry for the browser. Activates only when VITE_SENTRY_DSN is set,
// and removes personal data before anything is sent.
function maskPhones(value) {
  return String(value || '').replace(/(?:\+?91)?\d{10}/g, '[phone]');
}

function scrubEvent(event) {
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
  if (event.message) event.message = maskPhones(event.message);
  for (const exception of event.exception?.values || []) {
    if (exception.value) exception.value = maskPhones(exception.value);
  }
  return event;
}

export async function initSentryClient() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return null;

  const Sentry = await import('@sentry/react');
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0.1,
    sendDefaultPii: false,
    beforeSend: scrubEvent,
  });

  window.__eatlyReportError = (error) => Sentry.captureException(error);
  return Sentry;
}
