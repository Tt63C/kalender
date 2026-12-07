import { z } from 'zod';

export const OTP_LENGTH = 6;
/** Supabase allows one OTP request per address every 60 seconds. */
export const OTP_RESEND_SECONDS = 60;

const emailSchema = z.email();

export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidEmail(input: string): boolean {
  return emailSchema.safeParse(normalizeEmail(input)).success;
}

/** Keeps only digits (pasted codes may contain spaces or dashes) and limits the length. */
export function sanitizeOtp(input: string): string {
  return input.replace(/\D/g, '').slice(0, OTP_LENGTH);
}

export function isCompleteOtp(input: string): boolean {
  return new RegExp(`^\\d{${OTP_LENGTH}}$`).test(input);
}
