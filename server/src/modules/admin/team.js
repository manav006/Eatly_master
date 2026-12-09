import { ApiError } from '../../utils/ApiError.js';
import { User } from '../users/model.js';
import { AdminInvite } from './team.model.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function serializeAdmin(user) {
  return {
    id: String(user._id),
    name: user.name || '',
    email: user.email || '',
    phone: user.phone || '',
    isSuperAdmin: Boolean(user.isSuperAdmin),
    createdAt: user.createdAt,
  };
}

function serializeInvite(invite) {
  return {
    id: String(invite._id),
    email: invite.email,
    invitedBy: String(invite.invitedBy),
    createdAt: invite.createdAt,
    expiresAt: invite.expiresAt,
  };
}

export async function listTeam() {
  const [admins, invites] = await Promise.all([
    User.find({ role: 'admin' }).select('name email phone isSuperAdmin createdAt').sort({ createdAt: 1 }),
    AdminInvite.find({ usedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }),
  ]);
  return {
    admins: admins.map(serializeAdmin),
    invites: invites.map(serializeInvite),
  };
}

function assertSuperAdmin(user) {
  if (!user?.isSuperAdmin) {
    throw new ApiError(403, 'FORBIDDEN', 'Only the super admin can manage the admin team.');
  }
}

export async function inviteAdmin(requester, rawEmail) {
  assertSuperAdmin(requester);
  const email = String(rawEmail || '').trim().toLowerCase();

  const existingAdmin = await User.findOne({ email, role: 'admin' }).select('_id');
  if (existingAdmin) {
    throw new ApiError(409, 'ALREADY_ADMIN', 'That email already belongs to an admin account.');
  }

  const pending = await AdminInvite.findOne({
    email,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });
  if (pending) {
    return {
      data: { invite: serializeInvite(pending) },
      targetId: String(pending._id),
      details: { email },
    };
  }

  const invite = await AdminInvite.create({
    email,
    invitedBy: requester._id,
    expiresAt: new Date(Date.now() + 7 * DAY_MS),
  });
  return {
    data: { invite: serializeInvite(invite) },
    targetId: String(invite._id),
    details: { email },
  };
}

export async function removeAdmin(requester, targetId) {
  assertSuperAdmin(requester);
  const target = await User.findById(targetId);
  if (!target) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'That user was not found.');
  }
  if (target.isSuperAdmin) {
    throw new ApiError(400, 'SUPER_ADMIN_PROTECTED', 'The super admin cannot be removed.');
  }
  if (String(target._id) === String(requester._id)) {
    throw new ApiError(400, 'CANNOT_REMOVE_SELF', 'You cannot remove yourself. Ask the super admin.');
  }
  if (target.role !== 'admin') {
    throw new ApiError(400, 'NOT_ADMIN', 'That user is not an admin.');
  }
  target.role = 'customer';
  target.isSuperAdmin = false;
  await target.save();
  return {
    data: { removed: true, userId: String(target._id), email: target.email || '' },
    targetId: String(target._id),
    details: { email: target.email || '' },
  };
}

export async function cancelInvite(requester, inviteId) {
  assertSuperAdmin(requester);
  const invite = await AdminInvite.findById(inviteId);
  if (!invite) {
    throw new ApiError(404, 'INVITE_NOT_FOUND', 'That invite was not found.');
  }
  await AdminInvite.deleteOne({ _id: invite._id });
  return {
    data: { cancelled: true, email: invite.email },
    targetId: String(invite._id),
    details: { email: invite.email },
  };
}
