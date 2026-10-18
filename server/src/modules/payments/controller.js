import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { PAYMENT_METHOD } from '../../config/constants.js';
import { Order } from '../orders/model.js';
import { handleRazorpayWebhook, verifyCheckoutAndCapture } from './service.js';

export const razorpayWebhook = asyncHandler(async (req, res) => {
  const rawBody = req.rawBody;
  if (!rawBody) {
    throw new ApiError(400, 'RAW_BODY_MISSING', 'Webhook body could not be read.');
  }

  const result = await handleRazorpayWebhook({
    rawBody,
    headers: req.headers,
    body: req.body,
  });

  res.status(200).json({ success: true, data: result, error: null, meta: null });
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.orderId);
  if (!order || String(order.customer) !== String(req.user._id)) {
    throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }
  if (order.paymentMethod !== PAYMENT_METHOD.ONLINE) {
    throw new ApiError(400, 'NOT_AN_ONLINE_PAYMENT', 'This order is not an online payment.');
  }

  const { order: updated } = await verifyCheckoutAndCapture(order, {
    razorpayOrderId: req.body.razorpay_order_id,
    razorpayPaymentId: req.body.razorpay_payment_id,
    razorpaySignature: req.body.razorpay_signature,
  });

  res.status(200).json({
    success: true,
    data: { id: String(updated._id), orderNo: updated.orderNo, status: updated.status },
    error: null,
    meta: null,
  });
});
