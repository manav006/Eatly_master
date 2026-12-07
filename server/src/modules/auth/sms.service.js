import { env, isProduction } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

const MSG91_OTP_URL = 'https://control.msg91.com/api/v5/otp';

// Talks to MSG91's OTP API. Dependency-injected fetch/timeout so tests can
// simulate success, failure and a timeout without network access.
export async function sendMsg91Otp({
  phone,
  otp,
  authKey,
  templateId,
  senderId = '',
  timeoutMs = 10000,
  fetchImpl = fetch,
}) {
  if (!authKey || !templateId) {
    throw new ApiError(503, 'SMS_NOT_CONFIGURED', 'SMS service is not configured.');
  }

  const mobile = String(phone).replace(/^\+/, '');
  const params = new URLSearchParams({
    template_id: templateId,
    mobile,
    authkey: authKey,
    otp: String(otp),
  });
  if (senderId) params.set('sender', senderId);

  let response;
  try {
    response = await fetchImpl(`${MSG91_OTP_URL}?${params.toString()}`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error?.name === 'AbortError' || error?.name === 'TimeoutError') {
      throw new ApiError(504, 'SMS_TIMEOUT', 'The SMS service timed out. Please try again.');
    }
    throw new ApiError(502, 'SMS_SEND_FAILED', 'Could not send the OTP SMS. Please try again.');
  }

  if (!response.ok) {
    throw new ApiError(
      502,
      'SMS_SEND_FAILED',
      `The SMS provider rejected the request (${response.status}). Please try again.`
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // MSG91 sometimes returns an empty body; a 2xx is enough.
  }
  if (payload && String(payload.type).toLowerCase() === 'error') {
    throw new ApiError(502, 'SMS_SEND_FAILED', 'The SMS provider could not deliver the OTP.');
  }

  return { sent: true, provider: 'msg91' };
}

export async function sendOtpSms(phone, otp) {
  if (!isProduction) {
    console.log(`[sms:dev] No real SMS sent (development). OTP for ${phone} is ${otp}.`);
    return { sent: false, provider: 'dev' };
  }

  // Production: never log the OTP or the phone number.
  return sendMsg91Otp({
    phone,
    otp,
    authKey: env.msg91AuthKey,
    templateId: env.msg91TemplateId,
    senderId: env.msg91SenderId,
  });
}
