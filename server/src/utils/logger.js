import { env } from '../config/env.js';

const SECRET_KEY = /authorization|cookie|token|otp|password|secret|authkey/i;
const PHONE_PATTERN = /(?:\+?91)?\d{10}/g;

// Never write a full phone number to a log line.
export function maskPhone(value) {
  return String(value ?? '').replace(PHONE_PATTERN, (match) => {
    const digits = match.replace(/\D/g, '');
    return `+91${digits.slice(-10, -7)}***${digits.slice(-3)}`;
  });
}

// asha@example.com -> as***@example.com
export function maskEmail(value) {
  return String(value ?? '').replace(
    /([^@\s]{1,2})[^@\s]*(@[^@\s]+)/g,
    (_match, start, domain) => `${start}***${domain}`
  );
}

function scrubValue(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '[deep]';
  if (typeof value === 'string') return maskPhone(value).slice(0, 2000);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: maskPhone(value.message),
      ...(env.nodeEnv === 'production' ? {} : { stack: value.stack }),
    };
  }
  if (Array.isArray(value)) return value.slice(0, 20).map((entry) => scrubValue(entry, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [key, entry] of Object.entries(value).slice(0, 30)) {
      out[key] = SECRET_KEY.test(key) ? '[redacted]' : scrubValue(entry, depth + 1);
    }
    return out;
  }
  return String(value);
}

function write(level, message, fields) {
  const payload = fields ? scrubValue(fields) : undefined;
  if (env.nodeEnv === 'production') {
    const entry = {
      level,
      time: new Date().toISOString(),
      message: maskPhone(message),
      ...(payload && typeof payload === 'object' ? payload : payload ? { detail: payload } : {}),
    };
    const line = JSON.stringify(entry);
    if (level === 'error') console.error(line);
    else if (level === 'warn') console.warn(line);
    else console.log(line);
    return;
  }
  const printer = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  if (payload === undefined) printer(`[${level}] ${message}`);
  else printer(`[${level}] ${message}`, payload);
}

export const logger = {
  info: (message, fields) => write('info', message, fields),
  warn: (message, fields) => write('warn', message, fields),
  error: (message, fields) => write('error', message, fields),
};

export { scrubValue };
