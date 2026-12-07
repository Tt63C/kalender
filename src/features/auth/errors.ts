/**
 * Maps supabase-js auth errors to German messages for the login screen.
 * Error codes: https://supabase.com/docs/guides/auth/debugging/error-codes
 */

type ErrorLike = { code?: unknown; name?: unknown; status?: unknown };

function asErrorLike(error: unknown): ErrorLike {
  return typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
}

export function authErrorMessage(error: unknown): string {
  const { code, name, status } = asErrorLike(error);

  if (name === 'AuthRetryableFetchError' || status === 0 || name === 'TypeError') {
    return 'Keine Verbindung zum Server. Prüfe deine Internetverbindung.';
  }

  switch (code) {
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Zu viele Versuche. Bitte warte eine Minute und versuche es dann erneut.';
    case 'otp_expired':
      return 'Der Code ist falsch oder abgelaufen. Prüfe ihn oder fordere einen neuen an.';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Bitte gib eine gültige E-Mail-Adresse ein.';
    case 'signup_disabled':
    case 'otp_disabled':
    case 'email_provider_disabled':
    case 'user_banned':
      return 'Mit dieser E-Mail-Adresse ist keine Anmeldung möglich.';
    default:
      return 'Anmeldung fehlgeschlagen. Bitte versuche es erneut.';
  }
}
