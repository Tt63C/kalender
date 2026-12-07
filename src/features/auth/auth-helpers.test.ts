import { authErrorMessage } from './errors';
import { isCompleteOtp, isValidEmail, normalizeEmail, sanitizeOtp } from './validation';

describe('validation', () => {
  it('normalizes emails', () => {
    expect(normalizeEmail('  Ich@Example.DE ')).toBe('ich@example.de');
  });

  it('validates emails', () => {
    expect(isValidEmail('ich@example.de')).toBe(true);
    expect(isValidEmail(' Ich@Example.de ')).toBe(true);
    expect(isValidEmail('ich@')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('sanitizes pasted codes', () => {
    expect(sanitizeOtp('123 456')).toBe('123456');
    expect(sanitizeOtp('12-34-56-78')).toBe('123456');
    expect(sanitizeOtp('abc')).toBe('');
  });

  it('recognizes complete codes', () => {
    expect(isCompleteOtp('123456')).toBe(true);
    expect(isCompleteOtp('12345')).toBe(false);
    expect(isCompleteOtp('12345a')).toBe(false);
  });
});

describe('authErrorMessage', () => {
  it.each([
    [{ code: 'over_email_send_rate_limit', status: 429 }, 'Zu viele Versuche'],
    [{ code: 'otp_expired', status: 403 }, 'falsch oder abgelaufen'],
    [{ code: 'email_address_invalid', status: 400 }, 'gültige E-Mail-Adresse'],
    [{ code: 'signup_disabled', status: 422 }, 'keine Anmeldung möglich'],
    [{ name: 'AuthRetryableFetchError', status: 0 }, 'Keine Verbindung'],
    [{ code: 'something_new', status: 500 }, 'Anmeldung fehlgeschlagen'],
    [null, 'Anmeldung fehlgeschlagen'],
    ['boom', 'Anmeldung fehlgeschlagen'],
  ])('%p -> %s', (error, expected) => {
    expect(authErrorMessage(error)).toContain(expected);
  });
});
