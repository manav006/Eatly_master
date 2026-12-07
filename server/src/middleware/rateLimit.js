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

export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many uploads. Please wait a few minutes and try again.' },
    meta: null,
  },
});

// GPS pings: at most one per second on average.
export const locationLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many location updates. Please slow down.' },
    meta: null,
  },
});

// Order creation is expensive (pricing, coupon checks, rider assignment later).
export const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many orders in a short time. Please wait a few minutes.' },
    meta: null,
  },
});

// The geocoding proxy calls a third-party service; keep usage polite.
export const geocodeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many address searches. Please slow down.' },
    meta: null,
  },
});
