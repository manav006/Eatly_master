import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { demoLogin, fetchPublicConfig, requestOtp, verifyOtp } from '../api/auth.js';
import { acceptTerms, updateMe, getMe } from '../api/users.js';
import { useAuthStore } from '../store/authStore.js';
import { TERMS_VERSION } from '../lib/constants.js';
import {
  AREA_PATHS,
  canAccessPath,
  hasExtraArea,
  rememberedAreaFor,
} from '../lib/areas.js';
import { apiErrorMessage } from '../lib/apiError.js';

const RESEND_SECONDS = 60;

// m***@gmail.com - enough to recognise the inbox, never the full address.
function maskEmail(value) {
  const [name, domain] = String(value || '').split('@');
  if (!domain) return String(value || '');
  return `${name.slice(0, 1)}***@${domain}`;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession, setUser, accessToken, user: sessionUser } = useAuthStore();

  const [step, setStep] = useState('phone');
  const [tab, setTab] = useState('phone');
  const [phoneOtpMode, setPhoneOtpMode] = useState('fixed');
  const [emailOtpMode, setEmailOtpMode] = useState('off');
  const [configLoaded, setConfigLoaded] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [demoMode, setDemoMode] = useState(false);
  const [demoBusy, setDemoBusy] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  const phoneEnabled = phoneOtpMode !== 'off';
  const emailEnabled = emailOtpMode === 'smtp';
  const isEmail = tab === 'email';
  const identifier = isEmail ? email : phone;
  const from = location.state?.from || null;

  useEffect(() => {
    fetchPublicConfig()
      .then((config) => {
        const nextPhoneMode = config.phoneOtpMode || 'fixed';
        const nextEmailMode = config.emailOtpMode || 'off';
        setPhoneOtpMode(nextPhoneMode);
        setEmailOtpMode(nextEmailMode);
        setDemoMode(Boolean(config.demoMode));
        setDemoOtpHint(config.demoOtp || '');
        if (nextPhoneMode === 'off' && nextEmailMode === 'smtp') setTab('email');
      })
      .catch(() => {})
      .finally(() => setConfigLoaded(true));
  }, []);

  // Arriving here already logged in via a demo button (e.g. from /demo)
  // still needs the first-login Terms acceptance.
  useEffect(() => {
    if (accessToken && sessionUser && !sessionUser.acceptedTermsAt) setStep('terms');
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (step !== 'otp' || resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [step, resendIn]);

  // Everyone is a customer first - there is no role choice at login.
  // Routing after login comes from capabilities: a remembered choice on
  // this device wins, then a valid return URL, then the "Where to?"
  // chooser for accounts with extra areas, else the customer home.
  function destinationFor(user) {
    const remembered = rememberedAreaFor(user);
    if (remembered && AREA_PATHS[remembered]) return AREA_PATHS[remembered];
    if (from && canAccessPath(from, user)) return from;
    if (hasExtraArea(user)) return '/where';
    return '/';
  }

  function goNext(user) {
    navigate(destinationFor(user), { replace: true });
  }

  // First login must accept the Terms and Privacy Policy before continuing.
  function proceed(user) {
    if (!user.acceptedTermsAt) {
      setStep('terms');
      return;
    }
    goNext(user);
  }

  // Store the session, refresh capabilities from /users/me, then route.
  async function finishLogin(data) {
    setSession(data);
    let user = data.user;
    try {
      const me = await getMe();
      setUser(me);
      user = me;
    } catch {
      // Fall back to the capabilities already returned by the login call.
    }
    if (data.isNewUser && !user.name) {
      setStep('name');
      return;
    }
    proceed(user);
  }

  async function sendCode() {
    setError('');
    setLoading(true);
    try {
      const payload = isEmail ? { email } : { phone };
      const data = await requestOtp(payload);
      if (data.email) setEmail(data.email);
      if (data.phone) setPhone(data.phone);
      // The email OTP is delivered by email only - never show it on screen.
      setDevOtp(isEmail ? '' : data.devOtp || '');
      setOtp('');
      setResendIn(RESEND_SECONDS);
      setStep('otp');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleRequest(event) {
    event.preventDefault();
    await sendCode();
  }

  async function handleResend() {
    if (resendIn > 0) return;
    await sendCode();
  }

  async function handleVerify(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await verifyOtp({
        ...(isEmail ? { email } : { phone }),
        otp,
      });
      await finishLogin(data);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  // One-click demo login (DEMO_MODE servers only, seeded demo accounts).
  async function handleDemoLogin(persona) {
    setError('');
    setDemoBusy(persona);
    try {
      const data = await demoLogin(persona);
      await finishLogin(data);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setDemoBusy('');
    }
  }

  async function handleName(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await updateMe({ name });
      setUser(user);
      proceed(user);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleTerms(event) {
    event.preventDefault();
    if (!agreed) return;
    setError('');
    setLoading(true);
    try {
      const user = await acceptTerms(TERMS_VERSION);
      setUser(user);
      goNext(user);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function backToIdentifier() {
    setStep('phone');
    setOtp('');
    setError('');
    setResendIn(0);
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold">Log in to Eatly</h1>
        <p className="mt-1 text-sm text-gray-500">
          {isEmail
            ? 'We use your email address and a one-time code. No password needed.'
            : 'We use your mobile number and an OTP. No password needed.'}
        </p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        {step === 'phone' && configLoaded && !phoneEnabled && !emailEnabled && (
          <p className="mt-6 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Login is not available on this server right now. Please try again later.
          </p>
        )}

        {step === 'phone' && (
          <form className="mt-6 space-y-4" onSubmit={handleRequest}>
            {phoneEnabled && emailEnabled && (
              <div className="grid grid-cols-2 rounded-lg bg-gray-100 p-1" role="tablist" aria-label="Login method">
                {[
                  ['phone', 'Phone'],
                  ['email', 'Email'],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={tab === value}
                    onClick={() => {
                      setTab(value);
                      setError('');
                    }}
                    className={`rounded-md px-3 py-2 text-sm font-semibold ${
                      tab === value ? 'bg-white text-eatly shadow-sm' : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {isEmail ? (
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Email address</span>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 text-base focus:border-eatly focus:outline-none"
                  required
                />
              </label>
            ) : (
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Mobile number</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="9000000002"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 text-base focus:border-eatly focus:outline-none"
                  required
                />
              </label>
            )}
            {!isEmail && phoneOtpMode === 'fixed' && demoOtpHint && (
              <p className="text-sm text-gray-500">Demo: use OTP {demoOtpHint}</p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
            >
              {loading ? 'Sending...' : isEmail ? 'Email me a code' : 'Send OTP'}
            </button>
            {demoMode && (
              <details className="rounded-lg border border-dashed border-ink-200 p-3">
                <summary className="cursor-pointer text-sm font-semibold text-ink-700">
                  Try a demo account
                </summary>
                <p className="mb-2 mt-2 text-sm text-ink-500">
                  One-click login with a seeded demo account:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['customer', 'Demo customer'],
                    ['restaurant-owner', 'Demo restaurant'],
                    ['rider', 'Demo rider'],
                  ].map(([persona, label]) => (
                    <button
                      key={persona}
                      type="button"
                      disabled={Boolean(demoBusy)}
                      onClick={() => handleDemoLogin(persona)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
                    >
                      {demoBusy === persona ? 'Logging in...' : label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-ink-400">
                  Full list of demo accounts on the <a href="/demo" className="font-semibold text-brand-600 underline">demo page</a>.
                </p>
              </details>
            )}
          </form>
        )}

        {step === 'otp' && (
          <form className="mt-6 space-y-4" onSubmit={handleVerify}>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">
                {isEmail
                  ? `We sent a 6-digit code to ${maskEmail(email)}. Check your inbox and spam folder.`
                  : `Enter the 6-digit code sent to ${identifier}`}
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder={isEmail ? '6-digit code' : '123456'}
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 text-center text-2xl tracking-[0.5em] focus:border-eatly focus:outline-none"
                required
              />
            </label>
            {!isEmail && devOtp && (
              <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
                Development mode: no SMS is sent. Your OTP is{' '}
                <span className="font-semibold">{devOtp}</span>.
              </p>
            )}
            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
            >
              {loading ? 'Verifying...' : 'Verify code'}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={backToIdentifier}
                className="font-medium text-gray-500 hover:text-gray-700"
              >
                Change {isEmail ? 'email' : 'number'}
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={resendIn > 0 || loading}
                className="font-semibold text-eatly disabled:text-gray-400"
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {step === 'name' && (
          <form className="mt-6 space-y-4" onSubmit={handleName}>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Welcome! What should we call you?</span>
              <input
                type="text"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 text-base focus:border-eatly focus:outline-none"
                required
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
            >
              {loading ? 'Saving...' : 'Continue'}
            </button>
          </form>
        )}

        {step === 'terms' && (
          <form className="mt-6 space-y-4" onSubmit={handleTerms}>
            <p className="text-sm text-gray-600">
              Before you continue, please read and accept our{' '}
              <a href="/legal/terms" target="_blank" rel="noreferrer" className="font-semibold text-eatly underline">
                Terms of Use
              </a>{' '}
              and{' '}
              <a href="/legal/privacy" target="_blank" rel="noreferrer" className="font-semibold text-eatly underline">
                Privacy Policy
              </a>
              .
            </p>
            <label className="flex items-start gap-2 rounded-lg border border-gray-200 p-3 text-sm">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(event) => setAgreed(event.target.checked)}
                className="mt-0.5 accent-eatly"
              />
              I am 18 or older and I accept the Terms of Use and Privacy Policy.
            </label>
            <button
              type="submit"
              disabled={loading || !agreed}
              className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
            >
              {loading ? 'Saving...' : 'Accept and continue'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
