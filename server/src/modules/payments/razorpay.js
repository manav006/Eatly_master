import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env, isTest } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

let client = null;

export function isRazorpayConfigured() {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

function getClient() {
  if (!isRazorpayConfigured()) {
    throw new ApiError(
      503,
      'RAZORPAY_NOT_CONFIGURED',
      'Online payments are not configured on the server yet. Use Cash on Delivery or set the Razorpay keys in server/.env.'
    );
  }
  if (!client) {
    client = new Razorpay({ key_id: env.razorpayKeyId, key_secret: env.razorpayKeySecret });
  }
  return client;
}

function safeCompare(a, b) {
  const bufferA = Buffer.from(String(a || ''));
  const bufferB = Buffer.from(String(b || ''));
  if (bufferA.length !== bufferB.length) return false;
  return crypto.timingSafeEqual(bufferA, bufferB);
}

export async function createGatewayOrder({ amount, receipt, notes }) {
  if (isTest) {
    return {
      id: `order_test_${crypto.randomBytes(8).toString('hex')}`,
      amount,
      currency: 'INR',
      receipt,
      notes,
    };
  }
  const razorpay = getClient();
  return razorpay.orders.create({
    amount,
    currency: 'INR',
    receipt,
    notes,
  });
}

export function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  if (!isRazorpayConfigured()) return false;
  const expected = crypto
    .createHmac('sha256', env.razorpayKeySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeCompare(expected, signature);
}

export function verifyWebhookSignature(rawBody, signature) {
  if (!env.razorpayWebhookSecret) {
    throw new ApiError(
      503,
      'RAZORPAY_WEBHOOK_NOT_CONFIGURED',
      'Razorpay webhook secret is not set on the server.'
    );
  }
  const expected = crypto
    .createHmac('sha256', env.razorpayWebhookSecret)
    .update(rawBody)
    .digest('hex');
  return safeCompare(expected, signature);
}

export async function createGatewayRefund({ paymentId, amount }) {
  if (isTest) {
    return { id: `rfnd_test_${crypto.randomBytes(8).toString('hex')}`, payment_id: paymentId, amount };
  }
  const razorpay = getClient();
  return razorpay.refunds.create({ payment_id: paymentId, amount });
}
