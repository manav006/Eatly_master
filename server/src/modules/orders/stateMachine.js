import { ORDER_STATUS } from '../../config/constants.js';
import { ApiError } from '../../utils/ApiError.js';

// Section 7 of the Master Reference: only these moves are allowed.
const TRANSITIONS = {
  [ORDER_STATUS.PLACED]: [
    ORDER_STATUS.ACCEPTED,
    ORDER_STATUS.REJECTED,
    ORDER_STATUS.CANCELLED,
  ],
  [ORDER_STATUS.ACCEPTED]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.READY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.READY]: [ORDER_STATUS.RIDER_ASSIGNED, ORDER_STATUS.PICKED_UP, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.RIDER_ASSIGNED]: [ORDER_STATUS.PICKED_UP, ORDER_STATUS.READY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PICKED_UP]: [ORDER_STATUS.DELIVERED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
  [ORDER_STATUS.REJECTED]: [],
};

// Who may set each status. "system" is the timeout sweep and the dev simulator.
const ACTORS = {
  [ORDER_STATUS.ACCEPTED]: ['restaurant'],
  [ORDER_STATUS.REJECTED]: ['restaurant', 'system'],
  [ORDER_STATUS.PREPARING]: ['restaurant'],
  [ORDER_STATUS.READY]: ['restaurant'],
  [ORDER_STATUS.RIDER_ASSIGNED]: ['system', 'admin'],
  [ORDER_STATUS.PICKED_UP]: ['rider', 'admin'],
  [ORDER_STATUS.DELIVERED]: ['rider', 'admin'],
  [ORDER_STATUS.CANCELLED]: ['customer', 'admin', 'system'],
};

// The timestamp field written for each status.
const TIMESTAMP_FIELDS = {
  [ORDER_STATUS.ACCEPTED]: 'acceptedAt',
  [ORDER_STATUS.READY]: 'readyAt',
  [ORDER_STATUS.PICKED_UP]: 'pickedUpAt',
  [ORDER_STATUS.DELIVERED]: 'deliveredAt',
  [ORDER_STATUS.REJECTED]: 'rejectedAt',
  [ORDER_STATUS.CANCELLED]: 'cancelledAt',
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

export function canAct(to, by) {
  return (ACTORS[to] || []).includes(by);
}

export function assertActor(to, by) {
  if (!canAct(to, by)) {
    throw new ApiError(403, 'ACTION_NOT_ALLOWED', `The ${by} cannot set an order to ${to}.`);
  }
}

export function applyStatus(order, to, { by, note = '', at = new Date() } = {}) {
  assertTransition(order.status, to);
  if (to === ORDER_STATUS.CANCELLED && order.status !== ORDER_STATUS.PLACED && by !== 'admin') {
    throw new ApiError(403, 'ACTION_NOT_ALLOWED', 'Only an admin can cancel an accepted order.');
  }
  order.$where = { ...order.$where, status: order.status };
  assertActor(to, by);

  order.status = to;
  order.timeline.push({ status: to, by, note, at });

  const timestampField = TIMESTAMP_FIELDS[to];
  if (timestampField) order[timestampField] = at;

  if (to === ORDER_STATUS.DELIVERED) order.cashCollectedAt = at;
  if (to === ORDER_STATUS.CANCELLED) order.cancelledBy = by;
  if (to === ORDER_STATUS.REJECTED && note) order.rejectReason = note;

  return order;
}
