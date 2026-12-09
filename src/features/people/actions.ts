/**
 * Quick actions for people (PROMPT.md §7.12): tel:, mailto:, WhatsApp (https://wa.me/<number>).
 * WhatsApp needs the number with country code and digits only; numbers written nationally
 * ("0171 …") are taken as German (+49), the app's home country.
 */
const DEFAULT_COUNTRY_CODE = '49';

export function telUrl(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return cleaned.replace('+', '').length >= 3 ? `tel:${cleaned}` : null;
}

export function whatsappUrl(phone: string): string | null {
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    // already international
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = DEFAULT_COUNTRY_CODE + digits.slice(1);
  }
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

export function mailUrl(email: string): string | null {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? `mailto:${trimmed}` : null;
}

/** One value per line, trimmed, empty lines and duplicates dropped. */
export function splitLines(text: string): string[] {
  return [
    ...new Set(
      text
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l !== ''),
    ),
  ];
}
