import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { sendOtpEmail, setMailTransport } from '../src/services/mail.service.js';
import {
  mailConfigWarnings,
  validateOtpModeConfig,
} from '../src/config/productionEnv.js';
import { getHealth } from '../src/modules/health/health.controller.js';

const OTP = '135790';
const API_KEY = 'xkeysib-test-secret-key';
const SENDER = 'sender@example.com';
const originalFetch = global.fetch;

const MANAGED_ENV = [
  'MAIL_PROVIDER',
  'BREVO_API_KEY',
  'MAIL_FROM_EMAIL',
  'MAIL_FROM_NAME',
  'MAIL_TIMEOUT_MS',
  'SMTP_HOST',
  'SMTP_USER',
  'SMTP_PASS',
  'MAIL_FROM',
  'EMAIL_OTP_MODE',
  'DEMO_MODE',
  'NODE_ENV',
  'PHONE_OTP_MODE',
];

let savedEnv;

beforeEach(() => {
  savedEnv = Object.fromEntries(MANAGED_ENV.map((key) => [key, process.env[key]]));
  setMailTransport(null);
  process.env.MAIL_PROVIDER = 'brevo';
  process.env.BREVO_API_KEY = API_KEY;
  process.env.MAIL_FROM_EMAIL = SENDER;
  process.env.MAIL_FROM_NAME = 'Eatly Test';
  process.env.MAIL_TIMEOUT_MS = '1000';
  process.env.NODE_ENV = 'test';
  process.env.DEMO_MODE = 'false';
});

afterEach(() => {
  global.fetch = originalFetch;
  setMailTransport(null);
  jest.restoreAllMocks();
  for (const key of MANAGED_ENV) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

function captureConsole() {
  const lines = [];
  for (const level of ['log', 'warn', 'error']) {
    jest.spyOn(console, level).mockImplementation((...args) =>
      lines.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '))
    );
  }
  return lines;
}

describe('email provider: brevo (HTTPS)', () => {
  test('sends the OTP template through the Brevo API', async () => {
    const fetchMock = jest.fn(async () => ({ ok: true, status: 201 }));
    global.fetch = fetchMock;

    const result = await sendOtpEmail('user@example.com', OTP);

    expect(result).toEqual({ sent: true, provider: 'brevo' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(options.method).toBe('POST');
    expect(options.headers['api-key']).toBe(API_KEY);
    const body = JSON.parse(options.body);
    expect(body.sender).toEqual({ email: SENDER, name: 'Eatly Test' });
    expect(body.to).toEqual([{ email: 'user@example.com' }]);
    expect(body.subject).toMatch(/Eatly/);
    expect(body.textContent).toContain(OTP);
    expect(body.htmlContent).toContain(OTP);
  });

  test('a non-2xx response is a safe failure with no secrets in the log', async () => {
    const logs = captureConsole();
    global.fetch = jest.fn(async () => ({ ok: false, status: 400, text: async () => 'bad request' }));

    await expect(sendOtpEmail('user@example.com', OTP)).rejects.toMatchObject({
      statusCode: 502,
      code: 'EMAIL_SEND_FAILED',
      message: 'We could not send the code, please try again.',
    });

    const logged = logs.join('\n');
    expect(logged).not.toContain(OTP);
    expect(logged).not.toContain(API_KEY);
    expect(logged).not.toContain('user@example.com');
    expect(logged).toMatch(/400/);
  });

  test('a timeout aborts the request and returns a safe error', async () => {
    process.env.MAIL_TIMEOUT_MS = '20';
    const logs = captureConsole();
    global.fetch = jest.fn(
      (_url, options) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () =>
            reject(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }))
          );
        })
    );

    await expect(sendOtpEmail('user@example.com', OTP)).rejects.toMatchObject({
      statusCode: 502,
      code: 'EMAIL_SEND_FAILED',
      message: 'We could not send the code, please try again.',
    });

    const logged = logs.join('\n');
    expect(logged).toMatch(/timeout/);
    expect(logged).not.toContain(OTP);
    expect(logged).not.toContain(API_KEY);
  });

  test('the API key and the OTP are never logged on success', async () => {
    const logs = captureConsole();
    global.fetch = jest.fn(async () => ({ ok: true, status: 201 }));

    await sendOtpEmail('user@example.com', OTP);

    expect(logs.join('\n')).not.toContain(OTP);
    expect(logs.join('\n')).not.toContain(API_KEY);
  });
});

describe('email provider configuration', () => {
  test('missing Brevo keys are refused at startup', () => {
    const { ok, errors } = validateOtpModeConfig({
      PHONE_OTP_MODE: 'off',
      EMAIL_OTP_MODE: 'smtp',
      MAIL_PROVIDER: 'brevo',
    });
    expect(ok).toBe(false);
    expect(errors.join('\n')).toMatch(/BREVO_API_KEY/);
    expect(errors.join('\n')).toMatch(/MAIL_FROM_EMAIL/);
    expect(errors.join('\n')).toMatch(/MAIL_FROM_NAME/);

    const complete = validateOtpModeConfig({
      PHONE_OTP_MODE: 'off',
      EMAIL_OTP_MODE: 'smtp',
      MAIL_PROVIDER: 'brevo',
      BREVO_API_KEY: API_KEY,
      MAIL_FROM_EMAIL: SENDER,
      MAIL_FROM_NAME: 'Eatly',
    });
    expect(complete.ok).toBe(true);
  });

  test('an unknown MAIL_PROVIDER is rejected', () => {
    const { errors } = validateOtpModeConfig({ PHONE_OTP_MODE: 'off', EMAIL_OTP_MODE: 'off', MAIL_PROVIDER: 'pigeon' });
    expect(errors.join('\n')).toMatch(/MAIL_PROVIDER/);
  });

  test('a deployed SMTP setup warns about blocked ports and recommends Brevo', () => {
    const production = mailConfigWarnings({
      NODE_ENV: 'production',
      EMAIL_OTP_MODE: 'smtp',
      MAIL_PROVIDER: 'smtp',
    });
    expect(production.join('\n')).toMatch(/Render/);
    expect(production.join('\n')).toMatch(/MAIL_PROVIDER=brevo/);

    expect(
      mailConfigWarnings({ NODE_ENV: 'development', EMAIL_OTP_MODE: 'smtp', MAIL_PROVIDER: 'smtp' })
    ).toHaveLength(0);
    expect(
      mailConfigWarnings({ NODE_ENV: 'production', EMAIL_OTP_MODE: 'smtp', MAIL_PROVIDER: 'brevo' })
    ).toHaveLength(0);
  });

  test('health reports the provider name and a boolean, never the key', () => {
    const json = jest.fn();
    const res = { status: jest.fn(() => res), json };
    getHealth({ id: 'req-1' }, res);

    const body = json.mock.calls[0][0];
    expect(body.data.mailProvider).toBe('brevo');
    expect(body.data.mailConfigured).toBe(true);
    expect(JSON.stringify(body)).not.toContain(API_KEY);
  });
});

describe('email provider: smtp still works', () => {
  test('sends through the injected Nodemailer-style transport', async () => {
    process.env.MAIL_PROVIDER = 'smtp';
    const sent = [];
    setMailTransport({
      sendMail: async (message) => {
        sent.push(message);
        return { messageId: 'fake' };
      },
    });

    const result = await sendOtpEmail('user@example.com', OTP);

    expect(result).toEqual({ sent: true, provider: 'smtp' });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('user@example.com');
    expect(sent[0].text).toContain(OTP);
    expect(sent[0].html).toContain(OTP);
  });
});
