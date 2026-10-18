import rateLimit from 'express-rate-limit';
import { isTest } from '../config/env.js';

const skipInTest = () => isTest;

export const otpRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many OTP requests. Please try again later.' },
    meta: null,
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' },
    meta: null,
  },
});
