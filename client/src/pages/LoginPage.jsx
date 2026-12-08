import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { demoLogin, fetchPublicConfig, requestOtp, verifyOtp } from '../api/auth.js';
import { acceptTerms, updateMe } from '../api/users.js';
import { useAuthStore } from '../store/authStore.js';
import { areaPathForRole, TERMS_VERSION } from '../lib/constants.js';
import { apiErrorMessage } from '../lib/apiError.js';

const RESEND_SECONDS = 60;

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

  function goNext(role) {
    const home = areaPathForRole(role);
    const canUseFrom =
      from &&
      (from === home ||
        (home !== '/' && from.startsWith(home)) ||
        (home === '/' && from.startsWith('/')));
    navigate(canUseFrom ? from : home, { replace: true });
  }

  // First login must accept the Terms and Privacy Policy before continuing.
  function proceed(user) {
    if (!user.acceptedTermsAt) {
      setStep('terms');
      return;
    }
    goNext(user.role);
  }

  async function sendCode() {
    setError('');
    setLoading(true);
    try {
      const payload = isEmail ? { email } : { phone };
      const data = await requestOtp(payload);
      if (data.email) setEmail(data.email);
      if (data.phone) setPhone(data.phone);
      setDevOtp(data.devOtp || '');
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
      setSession(data);
      if (data.isNewUser && !data.user.name) {
        setStep('name');
      } else {
        proceed(data.user);
      }
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  // One-click demo login (DEMO_MODE servers only, seeded demo accounts).
  async function handleDemoLogin(role) {
    setError('');
    setDemoBusy(role);
    try {
      const data = await demoLogin(role);
      setSession(data);
      proceed(data.user);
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
      goNext(user.role);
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
              <div className="rounded-lg border border-dashed border-gray-300 p-3">
                <p className="mb-2 text-sm font-medium text-gray-700">
                  Just looking around? One-click demo login:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['customer', 'Demo customer'],
                    ['restaurant_owner', 'Demo restaurant'],
                    ['rider', 'Demo rider'],
                    ['admin', 'Demo admin'],
                  ].map(([role, label]) => (
                    <button
                      key={role}
                      type="button"
                      disabled={Boolean(demoBusy)}
                      onClick={() => handleDemoLogin(role)}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
                    >
                      {demoBusy === role ? 'Logging in...' : label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}

        {step === 'otp' && (
          <form className="mt-6 space-y-4" onSubmit={handleVerify}>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">
                Enter the 6-digit code sent to {identifier}
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 text-center text-2xl tracking-[0.5em] focus:border-eatly focus:outline-none"
                required
              />
            </label>
            {isEmail ? (
              <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
                Check your spam folder if you do not see the email.
              </p>
            ) : null}
            {devOtp && (
              <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
                Development mode: no {isEmail ? 'email' : 'SMS'} is sent. Your OTP is{' '}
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
