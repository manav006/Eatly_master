import crypto from 'node:crypto';

// Every request gets an id that is echoed in the response header and used in
// structured logs, so one request can be followed through the logs.
export function requestId(req, res, next) {
  const incoming = req.headers['x-request-id'];
  req.id =
    typeof incoming === 'string' && incoming.length > 0 && incoming.length <= 100
      ? incoming
      : crypto.randomUUID();
  res.setHeader('x-request-id', req.id);
  next();
}
