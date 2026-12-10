import nodemailer from 'nodemailer';
import { env, isDemoMode, currentMailProvider } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger, maskEmail } from '../utils/logger.js';

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const GENERIC_MAIL_ERROR = 'We could not send the code, please try again.';

let transporter = null;

// Swappable transport (tests inject a fake; a future provider can replace it).
export function setMailTransport(transport) {
  transporter = transport;
}

// Read a value at call time (tests switch these); '' means not configured.
function valueAt(key, current, source = process.env) {
  return source[key] === undefined ? current : source[key];
}

// Never returns secrets - only whether the chosen provider has what it needs.
export function isMailConfigured(source = process.env) {
  const provider = currentMailProvider(source);
  if (provider === 'brevo') {
    return Boolean(
      valueAt('BREVO_API_KEY', env.brevoApiKey, source) &&
        valueAt('MAIL_FROM_EMAIL', env.mailFromEmail, source) &&
        valueAt('MAIL_FROM_NAME', env.mailFromName, source)
    );
  }
  if (transporter) return true;
  return Boolean(
    valueAt('SMTP_HOST', env.smtpHost, source) &&
      valueAt('SMTP_USER', env.smtpUser, source) &&
      valueAt('SMTP_PASS', env.smtpPass, source) &&
      valueAt('MAIL_FROM', env.mailFrom, source)
  );
}

// The console fallback is for plain local development only - never demo mode
// (a public demo) and never production.
function devConsoleFallbackAllowed() {
  return process.env.NODE_ENV === 'development' && !isDemoMode();
}

function mailTimeoutMs() {
  const value = Number(process.env.MAIL_TIMEOUT_MS || env.mailTimeoutMs || 10000);
  return Number.isFinite(value) && value > 0 ? value : 10000;
}

function getTransporter() {
  if (transporter) return transporter;

  const host = valueAt('SMTP_HOST', env.smtpHost);
  const user = valueAt('SMTP_USER', env.smtpUser);
  const pass = valueAt('SMTP_PASS', env.smtpPass);
  const from = valueAt('MAIL_FROM', env.mailFrom);
  if (!host || !user || !pass || !from) {
    throw new ApiError(503, 'EMAIL_NOT_CONFIGURED', GENERIC_MAIL_ERROR);
  }

  transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || env.smtpPort),
    secure: Number(process.env.SMTP_PORT || env.smtpPort) === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return transporter;
}

export function otpEmailTemplate(otp) {
  const safeOtp = String(otp).replace(/[^0-9]/g, '');
  return {
    subject: 'Your Eatly login code',
    text: [
      'Your Eatly login code is:',
      '',
      safeOtp,
      '',
      'It expires in 5 minutes.',
      'Check your spam folder if you do not see it.',
      'If you did not ask for this code, you can ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111827">
        <h1 style="margin:0 0 8px;font-size:26px;color:#e23744">eatly</h1>
        <p style="margin:0 0 16px;font-size:15px">Use this code to log in to Eatly:</p>
        <p style="margin:0 0 16px;font-size:34px;font-weight:bold;letter-spacing:10px">${safeOtp}</p>
        <p style="margin:0 0 8px;font-size:14px">It expires in <b>5 minutes</b>.</p>
        <p style="margin:0 0 8px;font-size:14px">Check your spam folder if you do not see it.</p>
        <p style="margin:24px 0 0;font-size:12px;color:#6b7280">If you did not ask for this code, you can ignore this email.</p>
      </div>
    `,
  };
}

// Brevo's HTTPS API (works where outbound SMTP ports are blocked).
async function sendViaBrevo({ to, subject, text, html }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), mailTimeoutMs());

  try {
    const response = await fetch(BREVO_URL, {
      method: 'POST',
      headers: {
        'api-key': valueAt('BREVO_API_KEY', env.brevoApiKey),
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: {
          email: valueAt('MAIL_FROM_EMAIL', env.mailFromEmail),
          name: valueAt('MAIL_FROM_NAME', env.mailFromName),
        },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      // Status only: the response body could echo request details.
      logger.error('[mail] Brevo rejected the OTP email', {
        to: maskEmail(to),
        provider: 'brevo',
        status: response.status,
      });
      throw new ApiError(502, 'EMAIL_SEND_FAILED', GENERIC_MAIL_ERROR);
    }

    return { sent: true, provider: 'brevo' };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logger.error('[mail] Could not reach Brevo', {
      to: maskEmail(to),
      provider: 'brevo',
      reason: error?.name === 'AbortError' ? 'timeout' : 'network',
    });
    throw new ApiError(502, 'EMAIL_SEND_FAILED', GENERIC_MAIL_ERROR);
  } finally {
    clearTimeout(timer);
  }
}

// Small interface kept stable for the auth module: sendOtpEmail(to, otp).
// The provider is chosen by MAIL_PROVIDER (smtp | brevo).
export async function sendOtpEmail(to, otp, { transport } = {}) {
  const provider = currentMailProvider();

  if (!transport && !isMailConfigured()) {
    // Local development without a mail provider: print the code in the
    // SERVER console so the developer can still log in. Never in the API.
    if (devConsoleFallbackAllowed()) {
      logger.warn(
        `[mail] DEV-ONLY mailbox fallback (${provider} is not configured): the login code for ${maskEmail(
          to
        )} is ${otp}. Printed in local development only - never in demo or production.`
      );
      return { sent: false, provider: 'dev-console' };
    }
    throw new ApiError(503, 'EMAIL_NOT_CONFIGURED', GENERIC_MAIL_ERROR);
  }

  const { subject, text, html } = otpEmailTemplate(otp);

  if (provider === 'brevo' && !transport) {
    return sendViaBrevo({ to, subject, text, html });
  }

  const mailer = transport || getTransporter();
  try {
    await mailer.sendMail({
      from: valueAt('MAIL_FROM', env.mailFrom),
      to,
      subject,
      text,
      html,
    });
  } catch (error) {
    // Mask the address and never include the OTP or provider secrets.
    logger.error('[mail] Could not send the OTP email', { to: maskEmail(to), provider: 'smtp', error });
    throw new ApiError(502, 'EMAIL_SEND_FAILED', GENERIC_MAIL_ERROR);
  }

  return { sent: true, provider: 'smtp' };
}
