import { User } from '../users/model.js';

// Account deletion needs a human: orders and payouts have legal retention
// rules. This is the review queue for the admin panel.
export async function accountDeletions() {
  const users = await User.find({ deleteRequestedAt: { $ne: null } })
    .select('name phone email role deleteRequestedAt deleteRequestReason isActive')
    .sort({ deleteRequestedAt: -1 })
    .lean();

  return { data: users, meta: { total: users.length } };
}
