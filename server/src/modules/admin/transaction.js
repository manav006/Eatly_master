import mongoose from 'mongoose';

import { transaction } from '../../utils/transaction.js';

const auditSchema = new mongoose.Schema({
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  targetType: { type: String, required: true },
  targetId: { type: String, required: true },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  at: { type: Date, default: Date.now },
}, { timestamps: true });
auditSchema.index({ at: -1, _id: -1 });
export const AuditLog = mongoose.model('AuditLog', auditSchema);

export async function audited(req, targetType, action, change) {
  const { id, restaurantId, riderId, couponId, bannerId, payoutId } = req.params;
  const requestedTarget = id ?? restaurantId ?? riderId ?? couponId ?? bannerId ?? payoutId ?? 'platform';
  const result = await transaction(async () => {
    const result = await change();
    await AuditLog.create({
      admin: req.user._id, targetType, targetId: result.targetId ?? requestedTarget, action: targetType + '.' + action,
      details: result.details ?? req.body ?? {},
    });
    return result;
  });
  result.afterCommit?.();
  return result.data;
}
