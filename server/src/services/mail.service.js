import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger, maskEmail } from '../utils/logger.js';

let transporter = null;

// Swappable transport (tests inject a fake; a future provider can replace it).
export function setMailTransport(transport) {
  transporter = transport;
}

function getTransporter() {
  if (transporter) return transporter;
  if (!env.smtpHost || !env.smtpUser || !env.smtpPass || !env.mailFrom) {
    throw new ApiError(503, 'EMAIL_NOT_CONFIGURED', 'Email login is not configured.');
  }
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: { user: env.smtpUser, pass: env.smtpPass },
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

// Small interface: sendOtpEmail(to, otp). Swap the transport/provider later
// without touching the auth service.
export async function sendOtpEmail(to, otp, { transport } = {}) {
  const mailer = transport || getTransporter();
  const { subject, text, html } = otpEmailTemplate(otp);

  try {
    await mailer.sendMail({ from: env.mailFrom, to, subject, text, html });
  } catch (error) {
    // Mask the address and never include the OTP in the log.
    logger.error('[mail] Could not send the OTP email', { to: maskEmail(to), error });
    throw new ApiError(502, 'EMAIL_SEND_FAILED', 'Could not send the login email. Please try again.');
  }

  return { sent: true, provider: 'smtp' };
}
