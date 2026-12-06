import { ApiError } from '../../utils/ApiError.js';
import { RiderProfile, Delivery } from '../delivery/model.js';
import { RiderDeposit } from '../payouts/model.js';

async function findRiderOrThrow(riderProfileId) {
  const rider = await RiderProfile.findById(riderProfileId).populate('user', 'name phone');
  if (!rider) throw new ApiError(404, 'RIDER_NOT_FOUND', 'That delivery partner does not exist.');
  return rider;
}

// A deposit records cash handed back by the rider and lowers cash in hand.
// The conditional update guarantees it never goes below zero, even with two runs.
export async function depositCash(riderProfileId, payload, adminId) {
  const rider = await findRiderOrThrow(riderProfileId);

  const updated = await RiderProfile.findOneAndUpdate(
    { _id: rider._id, cashInHand: { $gte: payload.amount } },
    { $inc: { cashInHand: -payload.amount } },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(
      409,
      'INSUFFICIENT_CASH_IN_HAND',
      `The rider has ${rider.cashInHand} paise in hand - a deposit of ${payload.amount} paise is too much.`
    );
  }

  const deposit = await RiderDeposit.create({
    rider: rider.user._id,
    amount: payload.amount,
    reference: payload.reference || '',
    note: payload.note || '',
    recordedBy: adminId,
    at: new Date(),
  });

  return {
    data: {
      deposit: {
        id: deposit._id,
        rider: String(rider.user._id),
        amount: deposit.amount,
        reference: deposit.reference,
        note: deposit.note,
        at: deposit.at,
      },
      cashInHand: updated.cashInHand,
    },
    targetId: String(rider._id),
    details: { amount: payload.amount, reference: payload.reference || '', note: payload.note || '' },
  };
}

export async function cashLedger(riderProfileId) {
  const rider = await findRiderOrThrow(riderProfileId);
  const riderUserId = rider.user._id;

  const [deliveries, deposits] = await Promise.all([
    Delivery.find({ rider: riderUserId, status: 'delivered' })
      .populate('order', 'orderNo cashToCollect cashCollectedAt pricing deliveredAt')
      .sort({ deliveredAt: -1 })
      .lean(),
    RiderDeposit.find({ rider: riderUserId }).sort({ at: -1 }).populate('recordedBy', 'name').lean(),
  ]);

  const entries = [
    ...deliveries
      .filter((delivery) => delivery.order)
      .map((delivery) => ({
        type: 'delivery',
        orderNo: delivery.order.orderNo,
        amount: delivery.order.cashToCollect || 0,
        at: delivery.order.cashCollectedAt || delivery.deliveredAt,
        note: `Cash collected - order ${delivery.order.orderNo}`,
      })),
    ...deposits.map((deposit) => ({
      type: 'deposit',
      amount: -deposit.amount,
      at: deposit.at,
      note: deposit.note || 'Cash deposit',
      reference: deposit.reference,
      recordedBy: deposit.recordedBy?.name || '',
    })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));

  const collected = entries.filter((entry) => entry.type === 'delivery').reduce((sum, entry) => sum + entry.amount, 0);
  const deposited = entries.filter((entry) => entry.type === 'deposit').reduce((sum, entry) => sum - entry.amount, 0);

  return {
    data: {
      rider: {
        id: rider._id,
        name: rider.user?.name || '',
        phone: rider.user?.phone || '',
        cashInHand: rider.cashInHand,
      },
      entries,
      totals: { collected, deposited },
    },
  };
}
