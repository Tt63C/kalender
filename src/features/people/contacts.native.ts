/**
 * Import one iPhone contact (PROMPT.md §7.12) with expo-contacts ~58: the system picker
 * (`Contact.presentPicker()`), then name, emails, phones and job title of the chosen contact.
 * Reading the details needs contacts access; iOS asks once (full or limited access both work for the
 * chosen contact). The contact's notes field is not read (it would need an Apple entitlement).
 */
import { Contact, ContactField, requestPermissionsAsync } from 'expo-contacts';

import type { ImportedContact } from './repository';

export const contactsAvailable = true;

export class ContactsDeniedError extends Error {}

const FIELDS = [
  ContactField.FULL_NAME,
  ContactField.GIVEN_NAME,
  ContactField.FAMILY_NAME,
  ContactField.COMPANY,
  ContactField.JOB_TITLE,
  ContactField.EMAILS,
  ContactField.PHONES,
] as const;

export async function pickContact(): Promise<ImportedContact | null> {
  const contact = await Contact.presentPicker();
  if (contact === null) return null;
  const permission = await requestPermissionsAsync();
  if (!permission.granted) throw new ContactsDeniedError('Kein Zugriff auf Kontakte');
  const d = await contact.getDetails(FIELDS);
  const name =
    d.fullName?.trim() ||
    [d.givenName, d.familyName].filter(Boolean).join(' ').trim() ||
    d.company?.trim() ||
    'Kontakt';
  return {
    deviceContactId: contact.id,
    name,
    emails: (d.emails ?? []).map((e) => e.address ?? '').filter((e) => e !== ''),
    phones: (d.phones ?? []).map((p) => p.number ?? '').filter((p) => p !== ''),
    role: d.jobTitle?.trim() || null,
    notes: null,
  };
}
