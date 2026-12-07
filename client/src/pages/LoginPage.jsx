import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { requestOtp, verifyOtp } from '../api/auth.js';
import { acceptTerms, updateMe } from '../api/users.js';
import { useAuthStore } from '../store/authStore.js';
import { areaPathForRole, TERMS_VERSION } from '../lib/constants.js';
import { apiErrorMessage } from '../lib/apiError.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession, setUser } = useAuthStore();

  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [agreed, setAgreed] = useState(false);

  const from = location.state?.from || null;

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

  async function handleRequest(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await requestOtp(phone);
      setPhone(data.phone);
      setDevOtp(data.devOtp || '');
      setStep('otp');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await verifyOtp({ phone, otp });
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

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold">Log in to Eatly</h1>
        <p className="mt-1 text-sm text-gray-500">We use your mobile number and an OTP. No password needed.</p>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
        )}

        {step === 'phone' && (
          <form className="mt-6 space-y-4" onSubmit={handleRequest}>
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
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
            >
              {loading ? 'Sending...' : 'Send OTP'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form className="mt-6 space-y-4" onSubmit={handleVerify}>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Enter the 6-digit OTP sent to {phone}</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 text-center text-2xl tracking-[0.5em] focus:border-eatly focus:outline-none"
                required
              />
            </label>
            {devOtp && (
              <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
                Development mode: no SMS is sent. Your OTP is <span className="font-semibold">{devOtp}</span>.
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
            >
              {loading ? 'Verifying...' : 'Verify OTP'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setOtp('');
                setError('');
              }}
              className="w-full text-sm font-medium text-gray-500 hover:text-gray-700"
            >
              Change number
            </button>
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
