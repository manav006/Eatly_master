import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { ORDER_STATUS, PAYMENT_STATUS } from '../../config/constants.js';
import { Order } from '../orders/model.js';
import { Cart } from '../cart/model.js';
import { assertTransition } from '../orders/stateMachine.js';
import { Payment } from './model.js';
import {
  createGatewayOrder,
  createGatewayRefund,
  isRazorpayConfigured,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from './razorpay.js';

export async function initiateGatewayPayment(order) {
  const gatewayOrder = await createGatewayOrder({
    amount: order.pricing.total,
    receipt: order.orderNo,
    notes: { orderId: String(order._id) },
  });

  let payment = await Payment.findOne({ order: order._id });
  if (!payment) {
    payment = new Payment({ order: order._id, gateway: 'razorpay', amount: order.pricing.total });
  }
  payment.gatewayOrderId = gatewayOrder.id;
  payment.amount = order.pricing.total;
  payment.status = 'pending';
  payment.refundStatus = 'none';
  payment.refundAmount = 0;
  await payment.save();

  return {
    provider: 'razorpay',
    keyId: env.razorpayKeyId,
    orderId: gatewayOrder.id,
    amount: gatewayOrder.amount,
    currency: gatewayOrder.currency || 'INR',
  };
}

async function pushEvent(payment, eventId) {
  if (eventId && !payment.processedEventIds.includes(eventId)) {
    payment.processedEventIds.push(eventId);
  }
}

export async function applyPaymentSuccess(order, { paymentId = null, eventId = null, source = 'unknown', raw = null }) {
  const payment = await Payment.findOne({ order: order._id });
  if (!payment) {
    throw new ApiError(404, 'PAYMENT_NOT_FOUND', 'No payment record exists for this order.');
  }

  const alreadyProcessed =
    payment.processedEventIds.includes(eventId) ||
    (order.status === ORDER_STATUS.PLACED && payment.status === PAYMENT_STATUS.PAID);

  if (eventId) await pushEvent(payment, eventId);

  if (raw) payment.rawWebhook = raw;

  if (alreadyProcessed) {
    await payment.save();
    return { order, payment, alreadyProcessed: true };
  }

  if (order.status === ORDER_STATUS.PAYMENT_PENDING) {
    assertTransition(order.status, ORDER_STATUS.PLACED);
  }

  payment.status = PAYMENT_STATUS.PAID;
  if (paymentId) payment.gatewayPaymentId = paymentId;
  await payment.save();

  if (order.status !== ORDER_STATUS.PLACED) {
    order.status = ORDER_STATUS.PLACED;
  }
  order.paymentStatus = PAYMENT_STATUS.PAID;
  order.placedAt = order.placedAt || new Date();
  order.timeline.push({
    status: ORDER_STATUS.PLACED,
    by: 'system',
    note: `Payment confirmed (${source})`,
    at: new Date(),
  });
  await order.save();

  await Cart.deleteOne({ user: order.customer });

  return { order, payment, alreadyProcessed: false };
}

export async function applyPaymentFailure(order, { eventId = null, reason = '', raw = null }) {
  const payment = await Payment.findOne({ order: order._id });
  if (!payment) {
    throw new ApiError(404, 'PAYMENT_NOT_FOUND', 'No payment record exists for this order.');
  }

  if (eventId) await pushEvent(payment, eventId);
  if (raw) payment.rawWebhook = raw;

  const alreadyFailed =
    payment.status === PAYMENT_STATUS.FAILED && payment.processedEventIds.includes(eventId || '');

  if (!alreadyFailed) {
    payment.status = PAYMENT_STATUS.FAILED;
    await payment.save();

    if (order.status === ORDER_STATUS.PAYMENT_PENDING) {
      assertTransition(order.status, ORDER_STATUS.PAYMENT_FAILED);
      order.status = ORDER_STATUS.PAYMENT_FAILED;
      order.paymentStatus = PAYMENT_STATUS.FAILED;
      order.timeline.push({
        status: ORDER_STATUS.PAYMENT_FAILED,
        by: 'system',
        note: reason || 'Payment failed',
        at: new Date(),
      });
      await order.save();
    }
  }

  return { order, payment, alreadyProcessed: Boolean(alreadyFailed) };
}

export async function refundOrderPayment(order, { reason = '' } = {}) {
  const payment = await Payment.findOne({ order: order._id });
  if (!payment || payment.status !== PAYMENT_STATUS.PAID) return null;

  if (payment.refundStatus === 'processed' || payment.refundStatus === 'initiated') return payment;

  payment.refundAmount = payment.amount;

  if (!isRazorpayConfigured() || !payment.gatewayPaymentId) {
    payment.refundStatus = 'manual';
    payment.processedEventIds.push(`refund-manual:${Date.now()}`);
    await payment.save();
    order.paymentStatus = PAYMENT_STATUS.REFUNDED;
    order.timeline.push({
      status: order.status,
      by: 'system',
      note: reason || 'Refund pending - process it from the Razorpay dashboard',
      at: new Date(),
    });
    await order.save();
    return payment;
  }

  payment.refundStatus = 'initiated';
  await payment.save();

  try {
    await createGatewayRefund({
      paymentId: payment.gatewayPaymentId,
      amount: payment.refundAmount,
    });
    payment.refundStatus = 'processed';
    await payment.save();
    order.paymentStatus = PAYMENT_STATUS.REFUNDED;
    order.timeline.push({
      status: order.status,
      by: 'system',
      note: reason || 'Refund initiated for the full amount',
      at: new Date(),
    });
    await order.save();
    return payment;
  } catch (error) {
    payment.refundStatus = 'failed';
    await payment.save();
    throw new ApiError(502, 'REFUND_FAILED', `Refund could not be started: ${error.message}`);
  }
}

export async function handleRazorpayWebhook({ rawBody, headers, body }) {
  const signature = headers['x-razorpay-signature'];
  if (!signature || !verifyWebhookSignature(rawBody, signature)) {
    throw new ApiError(400, 'INVALID_WEBHOOK_SIGNATURE', 'Webhook signature does not match.');
  }

  const event = body?.event;
  const entity = body?.payload?.payment?.entity;
  const eventId = headers['x-razorpay-event-id'] || null;

  if (!entity) return { handled: false };

  const orderId = entity.notes?.orderId;
  if (!orderId) return { handled: false };

  const order = await Order.findById(orderId);
  if (!order) return { handled: false };

  const payment = await Payment.findOne({ order: order._id });
  if (!payment) return { handled: false };

  if (eventId && payment.processedEventIds.includes(eventId)) {
    return { handled: true, duplicate: true };
  }

  if (event === 'payment.captured') {
    await applyPaymentSuccess(order, {
      paymentId: entity.id,
      eventId,
      source: 'razorpay webhook',
      raw: body,
    });
    return { handled: true, duplicate: false };
  }

  if (event === 'payment.failed') {
    await applyPaymentFailure(order, {
      eventId,
      reason: entity.error_description || 'Payment failed',
      raw: body,
    });
    return { handled: true, duplicate: false };
  }

  if (eventId) {
    await pushEvent(payment, eventId);
    await payment.save();
  }
  return { handled: false };
}

export async function verifyCheckoutAndCapture(order, { razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  const payment = await Payment.findOne({ order: order._id });
  if (!payment) {
    throw new ApiError(404, 'PAYMENT_NOT_FOUND', 'No payment record exists for this order.');
  }
  if (payment.gatewayOrderId !== razorpayOrderId) {
    throw new ApiError(400, 'PAYMENT_ORDER_MISMATCH', 'That payment does not belong to this order.');
  }

  const valid = verifyCheckoutSignature({
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
  });
  if (!valid) {
    throw new ApiError(400, 'INVALID_PAYMENT_SIGNATURE', 'Payment signature verification failed.');
  }

  return applyPaymentSuccess(order, {
    paymentId: razorpayPaymentId,
    eventId: `checkout:${razorpayPaymentId}`,
    source: 'checkout verification',
    raw: null,
  });
}
