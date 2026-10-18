import { env, isProduction } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

export async function sendOtpSms(phone, otp) {
  if (!isProduction) {
    console.log(`[sms:dev] No real SMS sent (development). OTP for ${phone} is ${otp}.`);
    return { sent: false, provider: 'dev' };
  }

  if (!env.msg91AuthKey || !env.msg91TemplateId) {
    throw new ApiError(503, 'SMS_NOT_CONFIGURED', 'SMS service is not configured.');
  }

  throw new ApiError(503, 'SMS_NOT_IMPLEMENTED', 'MSG91 sending is not implemented yet.');
}
