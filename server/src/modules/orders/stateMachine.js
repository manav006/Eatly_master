import { ORDER_STATUS } from '../../config/constants.js';
import { ApiError } from '../../utils/ApiError.js';

const TRANSITIONS = {
  [ORDER_STATUS.PLACED]: [
    ORDER_STATUS.ACCEPTED,
    ORDER_STATUS.REJECTED,
    ORDER_STATUS.CANCELLED,
  ],
  [ORDER_STATUS.ACCEPTED]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.READY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.READY]: [ORDER_STATUS.RIDER_ASSIGNED, ORDER_STATUS.PICKED_UP],
  [ORDER_STATUS.RIDER_ASSIGNED]: [ORDER_STATUS.PICKED_UP, ORDER_STATUS.READY],
  [ORDER_STATUS.PICKED_UP]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
  [ORDER_STATUS.REJECTED]: [],
};

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

export function assertTransition(from, to) {
  if (!canTransition(from, to)) {
    throw new ApiError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Order cannot move from ${from} to ${to}.`
    );
  }
}

export function applyStatus(order, to, { by, note = '', at = new Date() } = {}) {
  assertTransition(order.status, to);
  order.status = to;
  order.timeline.push({ status: to, by, note, at });
  if (to === ORDER_STATUS.DELIVERED) order.cashCollectedAt = at;
  return order;
}
