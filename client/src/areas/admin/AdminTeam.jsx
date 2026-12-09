import { useCallback, useEffect, useState } from 'react';
import { getAdminTeam, inviteAdmin, removeAdmin, cancelAdminInvite } from '../../api/admin.js';
import { useAuthStore } from '../../store/authStore.js';
import { capabilitiesForUser } from '../../lib/areas.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { useToast } from '../../components/ui/Toast.jsx';
import { PageHeader, Card, ConfirmDialog } from '../../components/admin/AdminUI.jsx';

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Admin team management. Only the super admin (the account matching
// SUPER_ADMIN_EMAIL) can invite or remove admins; other admins see a
// read-only list. An invited person becomes an admin only after signing
// in with that email using a real emailed code (the invite is used once).
export default function AdminTeam() {
  const user = useAuthStore((state) => state.user);
  const { toast } = useToast();
  const isSuperAdmin = capabilitiesForUser(user).isSuperAdmin;
  const myId = String(user?.id || user?._id || '');

  const [team, setTeam] = useState({ admins: [], invites: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [confirm, setConfirm] = useState(null); // { type: 'remove'|'cancel-invite', target }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setTeam(await getAdminTeam());
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleInvite(event) {
    event.preventDefault();
    setInviting(true);
    setError('');
    try {
      await inviteAdmin(email.trim());
      setEmail('');
      toast('Invite created. They become an admin after signing in with that email using the real emailed code.');
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setInviting(false);
    }
  }

  async function handleConfirm() {
    if (!confirm) return;
    setBusy(true);
    setError('');
    try {
      if (confirm.type === 'remove') {
        await removeAdmin(confirm.target.id);
        toast('Admin access removed. It stops on their next request.');
      } else {
        await cancelAdminInvite(confirm.target.id);
        toast('Invite cancelled.');
      }
      setConfirm(null);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Admin team"
        subtitle="People with admin access to the Eatly platform."
      />

      {error && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={load} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {isSuperAdmin ? (
        <Card title="Add an admin" className="mb-4">
          <p className="mb-3 text-sm text-gray-600">
            Enter the email address of the person you want to make an admin. They will become an
            admin only after they sign in here with that exact email address using the real
            emailed code — never with a demo or fixed code. The invite expires after 7 days and
            works only once.
          </p>
          <form onSubmit={handleInvite} className="flex flex-wrap gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="teammate@example.com"
              aria-label="Email address to invite as admin"
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={inviting}
              className="rounded-lg bg-eatly px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
            >
              {inviting ? 'Inviting…' : 'Invite admin'}
            </button>
          </form>
        </Card>
      ) : (
        <Card className="mb-4">
          <p className="text-sm text-gray-600">
            You are signed in as an admin. Only the super admin can add or remove admins, so this
            list is read-only for you.
          </p>
        </Card>
      )}

      <Card title="Current admins" className="mb-4">
        {loading ? (
          <p className="py-4 text-sm text-gray-400">Loading admins…</p>
        ) : team.admins.length === 0 ? (
          <p className="py-2 text-sm text-gray-400">No admins found.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {team.admins.map((admin) => {
              const isSelf = String(admin.id) === myId;
              const canRemove = isSuperAdmin && !admin.isSuperAdmin && !isSelf;
              return (
                <li key={admin.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {admin.name || 'Unnamed'}
                      {admin.isSuperAdmin && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Super admin
                        </span>
                      )}
                      {isSelf && (
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-600">
                          You
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {admin.email || admin.phone || ''}
                      {admin.createdAt ? ` · since ${formatDate(admin.createdAt)}` : ''}
                    </p>
                  </div>
                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => setConfirm({ type: 'remove', target: admin })}
                      className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-bold text-red-600"
                    >
                      Remove access
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card title="Pending invites">
        {loading ? (
          <p className="py-4 text-sm text-gray-400">Loading invites…</p>
        ) : team.invites.length === 0 ? (
          <p className="py-2 text-sm text-gray-400">No pending invites.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {team.invites.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{invite.email}</p>
                  <p className="text-xs text-gray-500">
                    Invited {formatDate(invite.createdAt)} · expires {formatDate(invite.expiresAt)}
                  </p>
                </div>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setConfirm({ type: 'cancel-invite', target: invite })}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-bold text-red-600"
                  >
                    Cancel invite
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.type === 'remove' ? 'Remove admin access?' : 'Cancel this invite?'}
        message={
          !confirm
            ? ''
            : confirm.type === 'remove'
              ? `${confirm.target.name || confirm.target.email} will lose admin access immediately (on their next request) and will be a plain customer again.`
              : `The invite for ${confirm.target.email} will be cancelled. They can be invited again later.`
        }
        confirmLabel={confirm?.type === 'remove' ? 'Remove access' : 'Cancel invite'}
        tone="danger"
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
