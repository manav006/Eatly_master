import crypto from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';

function key() {
  const secret = env.bankEncryptionKey || env.jwtSecret;
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptValue(plaintext) {
  if (plaintext === undefined || plaintext === null || plaintext === '') return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptValue(payload) {
  if (!payload) return '';
  const [ivPart, tagPart, dataPart] = String(payload).split(':');
  if (!ivPart || !tagPart || !dataPart) return '';
  const decipher = crypto.createDecipheriv(ALGORITHM, key(), Buffer.from(ivPart, 'base64'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataPart, 'base64')), decipher.final()]);
  return decrypted.toString('utf8');
}

export function maskAccountNumber(payload) {
  const value = decryptValue(payload);
  if (value.length <= 4) return '****';
  return `${'*'.repeat(value.length - 4)}${value.slice(-4)}`;
}
