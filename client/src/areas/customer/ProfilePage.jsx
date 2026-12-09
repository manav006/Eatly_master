import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BadgeCheck,
  Bell,
  Bike,
  Camera,
  ChevronRight,
  CircleHelp,
  Heart,
  LogOut,
  MapPin,
  Pencil,
  ShieldCheck,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore.js';
import {
  getMe,
  updateMe,
  requestAccountDeletion,
  requestIdentifierOtp,
  verifyIdentifierOtp,
} from '../../api/users.js';
import { uploadImage } from '../../api/uploads.js';
import { fetchUnreadNotificationCount } from '../../api/engagement.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { capabilitiesForUser } from '../../lib/areas.js';
import { useLogout } from '../../lib/useLogout.js';
import { useToast } from '../../components/ui/Toast.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Skeleton, SkeletonLines } from '../../components/ui/Skeleton.jsx';

const APP_VERSION = '1.0.0';
const RESEND_SECONDS = 60;

const STATUS_LABELS = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  suspended: 'Suspended',
  blocked: 'Blocked',
};
const STATUS_TONES = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  suspended: 'danger',
  blocked: 'danger',
};

function IdentifierField({ kind, value, onSaved }) {
  const { toast } = useToast();
  const isPhone = kind === 'phone';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [otp, setOtp] = useState('');
  const [stage, setStage] = useState('input');
  const [devOtp, setDevOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (stage !== 'otp' || resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [stage, resendIn]);

  function reset() {
    setOpen(false);
    setStage('input');
    setInput('');
    setOtp('');
    setDevOtp('');
    setError('');
  }

  async function sendCode() {
    setError('');
    setBusy(true);
    try {
      const data = await requestIdentifierOtp({ [kind]: input.trim() });
      if (data.phone) setInput(data.phone);
      if (data.email) setInput(data.email);
      setDevOtp(data.devOtp || '');
      setOtp('');
      setResendIn(RESEND_SECONDS);
      setStage('otp');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setError('');
    setBusy(true);
    try {
      const updated = await verifyIdentifierOtp({ [kind]: input.trim(), otp });
      onSaved(updated);
      toast(`${isPhone ? 'Phone number' : 'Email'} saved. You can now log in with it.`, 'success');
      reset();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-ink-100 p-3">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm font-semibold text-ink-800">
          {isPhone ? 'Phone number' : 'Email address'}
        </p>
        {value ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700">
            <BadgeCheck className="h-4 w-4" aria-hidden="true" />
            Verified
          </span>
        ) : (
          <span className="text-xs text-ink-400">Not added</span>
        )}
      </div>
      <p className="mt-0.5 truncate text-sm text-ink-600">
        {value || `Add ${isPhone ? 'a phone number' : 'an email'} to secure your account`}
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-2 text-sm font-bold text-brand-600 hover:text-brand-700"
        >
          {value ? 'Change' : 'Add'}
        </button>
      ) : stage === 'input' ? (
        <div className="mt-3 space-y-2">
          <Input
            autoFocus
            type={isPhone ? 'tel' : 'email'}
            inputMode={isPhone ? 'numeric' : 'email'}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={isPhone ? '9000000002' : 'you@example.com'}
            aria-label={isPhone ? 'New mobile number' : 'New email address'}
          />
          <div className="flex gap-2">
            <Button size="sm" loading={busy} disabled={!input.trim()} onClick={sendCode}>
              Send code
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-ink-500">
            Enter the 6-digit code sent to <span className="font-semibold text-ink-800">{input}</span>
            {isPhone ? '.' : ' (check spam if it does not arrive).'}
          </p>
          {devOtp && (
            <p className="rounded-lg bg-green-50 px-3 py-2 text-xs text-green-700">
              Development/demo OTP: <span className="font-bold">{devOtp}</span>
            </p>
          )}
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            aria-label="6-digit verification code"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" loading={busy} disabled={otp.length !== 6} onClick={verify}>
              Verify and save
            </Button>
            <Button size="sm" variant="ghost" disabled={busy || resendIn > 0} onClick={sendCode}>
              {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function ProfileEditForm({ user, onSaved }) {
  const setUser = useAuthStore((state) => state.setUser);
  const { toast } = useToast();
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await updateMe({ name: name.trim() });
      setUser(updated);
      toast('Profile updated.', 'success');
      onSaved?.(updated);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Input
        label="Name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={60}
        placeholder="Your name"
      />

      <div>
        <h3 className="text-sm font-bold text-ink-800">Login details</h3>
        <p className="text-xs text-ink-400">Changing a phone or email needs a one-time code.</p>
        <div className="mt-2 space-y-2">
          <IdentifierField kind="phone" value={user?.phone || ''} onSaved={setUser} />
          <IdentifierField kind="email" value={user?.email || ''} onSaved={setUser} />
        </div>
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <Button type="submit" loading={saving} className="w-full">
        Save changes
      </Button>
    </form>
  );
}

function MenuRow({ to, onClick, icon: Icon, label, subtitle, badge, tone = '' }) {
  const inner = (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink-900">{label}</span>
        {subtitle && <span className="block truncate text-xs text-ink-500">{subtitle}</span>}
      </span>
      {badge ? (
        <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[11px] font-bold text-white">{badge}</span>
      ) : null}
      <ChevronRight className={`h-4 w-4 shrink-0 ${tone || 'text-ink-300'}`} aria-hidden="true" />
    </>
  );

  const classes =
    'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-ink-50';

  if (to) {
    return (
      <Link to={to} className={classes}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={classes}>
      {inner}
    </button>
  );
}

function WorkWithEatly({ user }) {
  const caps = capabilitiesForUser(user);
  return (
    <section aria-labelledby="work-with-eatly">
      <h2 id="work-with-eatly" className="px-1 pb-2 text-[11px] font-bold uppercase tracking-wide text-ink-400">
        Work with Eatly
      </h2>
      <Card className="divide-y divide-ink-100 overflow-hidden">
        {caps.restaurant ? (
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Store className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-900">Restaurant dashboard</p>
              <p className="truncate text-xs text-ink-500">{caps.restaurant.name || 'Your restaurant'}</p>
              <Badge tone={STATUS_TONES[caps.restaurant.status] || 'neutral'} className="mt-1">
                {STATUS_LABELS[caps.restaurant.status] || caps.restaurant.status || 'Status'}
              </Badge>
            </div>
            <Button to="/restaurant" size="sm" variant="secondary">
              Open
            </Button>
          </div>
        ) : (
          <Link to="/partner" className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-ink-50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Store className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink-900">Partner with Eatly</span>
              <span className="block text-xs text-ink-500">Register your restaurant</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-ink-300" aria-hidden="true" />
          </Link>
        )}

        {caps.rider ? (
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Bike className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-900">Rider dashboard</p>
              <Badge tone={STATUS_TONES[caps.rider.status] || 'neutral'} className="mt-1">
                {STATUS_LABELS[caps.rider.status] || caps.rider.status || 'Status'}
              </Badge>
            </div>
            <Button to="/rider" size="sm" variant="secondary">
              Open
            </Button>
          </div>
        ) : (
          <Link to="/ride" className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-ink-50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Bike className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink-900">Ride with Eatly</span>
              <span className="block text-xs text-ink-500">Earn by delivering</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-ink-300" aria-hidden="true" />
          </Link>
        )}

        {caps.isAdmin && (
          <MenuRow to="/admin" icon={ShieldCheck} label="Admin panel" subtitle="Manage the Eatly platform" />
        )}
      </Card>
    </section>
  );
}

export default function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useLogout();
  const { toast } = useToast();

  const [loading, setLoading] = useState(!user);
  const [loadError, setLoadError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [desktopSection, setDesktopSection] = useState('details');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const fileRef = useRef(null);

  async function load() {
    setLoadError('');
    try {
      const me = await getMe();
      setUser(me);
    } catch (err) {
      setLoadError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;
    getMe()
      .then((me) => alive && setUser(me))
      .catch((err) => alive && setLoadError(apiErrorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [setUser]);

  const unreadQuery = useQuery({
    queryKey: ['unread-notifications'],
    queryFn: fetchUnreadNotificationCount,
    enabled: Boolean(user),
    retry: false,
  });
  const unread = unreadQuery.data || 0;

  async function handleAvatar(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setAvatarBusy(true);
    try {
      const uploaded = await uploadImage(file);
      const updated = await updateMe({ avatarUrl: uploaded.url });
      setUser(updated);
      toast('Profile photo updated.', 'success');
    } catch (err) {
      toast(apiErrorMessage(err), 'error');
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleDeleteRequest() {
    const confirmed = window.confirm(
      'Request deletion of your Eatly account? Support will review it. Orders kept for tax records are not deleted.'
    );
    if (!confirmed) return;
    setDeleteBusy(true);
    try {
      const result = await requestAccountDeletion();
      setUser({ ...user, deleteRequestedAt: result.requestedAt });
      toast('Deletion request sent. Our team will contact you.', 'success');
    } catch (err) {
      toast(apiErrorMessage(err), 'error');
    } finally {
      setDeleteBusy(false);
    }
  }

  function openEdit() {
    if (window.matchMedia('(min-width: 768px)').matches) {
      setDesktopSection('details');
      return;
    }
    setEditOpen(true);
  }

  if (loading && !user) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-5">
        <div className="flex items-center gap-4 rounded-card border border-ink-100 bg-white p-5">
          <Skeleton className="h-14 w-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
        <SkeletonLines lines={6} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10 text-center">
        <p className="text-sm text-ink-500">{loadError || 'We could not load your profile.'}</p>
        <Button className="mt-4" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  const displayName = user.name || 'Your account';
  const contact = user.phone || user.email || '';

  const profileCard = (
    <Card className="p-5">
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <Avatar name={displayName} src={user.avatarUrl} size="lg" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={avatarBusy}
            aria-label="Change profile photo"
            className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-60"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatar}
            className="hidden"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-extrabold text-ink-900">{displayName}</p>
          <p className="truncate text-sm text-ink-500">{contact || 'Add a phone or email'}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={openEdit}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          Edit
        </Button>
      </div>
      {avatarBusy && <p className="mt-2 text-xs text-ink-400">Uploading photo…</p>}
    </Card>
  );

  const menu = (
    <Card className="divide-y divide-ink-100 overflow-hidden">
      <MenuRow to="/orders" icon={ShoppingBag} label="My orders" subtitle="Track and revisit your orders" />
      <MenuRow to="/favorites" icon={Heart} label="Favourites" subtitle="Restaurants you saved" />
      <MenuRow to="/addresses" icon={MapPin} label="Saved addresses" subtitle="Home, work and more" />
      <MenuRow
        to="/notifications"
        icon={Bell}
        label="Notifications"
        subtitle="Order updates and offers"
        badge={unread > 0 ? (unread > 99 ? '99+' : unread) : null}
      />
      <MenuRow to="/contact" icon={CircleHelp} label="Help and support" subtitle="Questions, issues and contact" />
    </Card>
  );

  const legal = (
    <Card className="p-4">
      <p className="text-sm font-semibold text-ink-900">Legal</p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold text-brand-600">
        <Link to="/legal/privacy" className="rounded-full bg-brand-50 px-3 py-1.5 hover:bg-brand-100">
          Privacy
        </Link>
        <Link to="/legal/terms" className="rounded-full bg-brand-50 px-3 py-1.5 hover:bg-brand-100">
          Terms
        </Link>
        <Link to="/legal/refunds" className="rounded-full bg-brand-50 px-3 py-1.5 hover:bg-brand-100">
          Refund policy
        </Link>
      </div>
      <button
        type="button"
        onClick={handleDeleteRequest}
        disabled={deleteBusy || Boolean(user.deleteRequestedAt)}
        className="mt-3 text-xs font-semibold text-red-600 underline-offset-2 hover:underline disabled:text-ink-400 disabled:no-underline"
      >
        {user.deleteRequestedAt
          ? `Deletion requested on ${new Date(user.deleteRequestedAt).toLocaleDateString('en-IN')}`
          : deleteBusy
            ? 'Sending request…'
            : 'Request account deletion'}
      </button>
    </Card>
  );

  const bottom = (
    <div className="space-y-3">
      <Button
        variant="secondary"
        className="w-full border-red-200 text-red-600 hover:bg-red-50"
        onClick={() => setConfirmLogout(true)}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Log out
      </Button>
      <p className="text-center text-[11px] text-ink-400">Eatly web v{APP_VERSION}</p>
    </div>
  );

  const work = <WorkWithEatly user={user} />;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-5">
      {/* Mobile: one column stack. */}
      <div className="space-y-5 md:hidden">
        {profileCard}
        {menu}
        {legal}
        {work}
        {bottom}
      </div>

      {/* Desktop: account menu on the left, selected section on the right. */}
      <div className="hidden gap-6 md:grid md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] md:items-start">
        <div className="space-y-5">
          {profileCard}
          <Card className="divide-y divide-ink-100 overflow-hidden">
            <MenuRow
              onClick={() => setDesktopSection('details')}
              icon={Pencil}
              label="Account details"
              subtitle="Name, phone and email"
            />
            <MenuRow to="/orders" icon={ShoppingBag} label="My orders" subtitle="Track and revisit your orders" />
            <MenuRow to="/favorites" icon={Heart} label="Favourites" subtitle="Restaurants you saved" />
            <MenuRow to="/addresses" icon={MapPin} label="Saved addresses" subtitle="Home, work and more" />
            <MenuRow
              to="/notifications"
              icon={Bell}
              label="Notifications"
              subtitle="Order updates and offers"
              badge={unread > 0 ? (unread > 99 ? '99+' : unread) : null}
            />
            <MenuRow to="/contact" icon={CircleHelp} label="Help and support" subtitle="Questions, issues and contact" />
            <MenuRow
              onClick={() => setDesktopSection('work')}
              icon={Store}
              label="Work with Eatly"
              subtitle="Restaurant, rider and admin areas"
            />
            {capabilitiesForUser(user).isAdmin && (
              <MenuRow to="/admin" icon={ShieldCheck} label="Admin panel" subtitle="Manage the Eatly platform" />
            )}
          </Card>
          {legal}
          {bottom}
        </div>

        <div className="space-y-5">
          {desktopSection === 'work' ? (
            work
          ) : (
            <Card className="p-5">
              <h1 className="text-xl font-extrabold text-ink-900">Account details</h1>
              <p className="mb-4 mt-1 text-sm text-ink-500">
                Update your name, verify a new phone number or email, and manage your photo from the card on the left.
              </p>
              {loadError && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{loadError}</p>}
              <ProfileEditForm user={user} onSaved={() => {}} />
            </Card>
          )}
        </div>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile">
        <ProfileEditForm user={user} onSaved={() => setEditOpen(false)} />
      </Modal>

      <Modal open={confirmLogout} onClose={() => setConfirmLogout(false)} title="Log out?">
        <p className="text-sm text-ink-600">
          You will need your phone or email and a one-time code to sign in again.
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmLogout(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={async () => {
              setConfirmLogout(false);
              await logout();
            }}
          >
            Log out
          </Button>
        </div>
      </Modal>
    </div>
  );
}
