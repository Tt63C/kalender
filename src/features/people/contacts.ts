/** Web: there is no address book; people are created by hand. */
import type { ImportedContact } from './repository';

export const contactsAvailable = false;

export class ContactsDeniedError extends Error {}

export async function pickContact(): Promise<ImportedContact | null> {
  return null;
}
