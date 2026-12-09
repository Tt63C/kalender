/** Picks an iPhone contact and adds it (or finds the person imported before). Returns the person id. */
import { Alert } from 'react-native';

import { useRepos } from '@/data/context';
import { useUndoStore } from '@/features/undo/undoStore';

import { ContactsDeniedError, pickContact } from './contacts';

export function useImportContact() {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  return async (): Promise<string | null> => {
    try {
      const contact = await pickContact();
      if (contact === null) return null;
      const result = await repos.people.importContact(contact);
      if (result.changes.entries.length > 0) {
        pushUndo(result.created ? `${contact.name} hinzugefügt` : `${contact.name} ergänzt`, result.changes);
      }
      return result.id;
    } catch (e) {
      Alert.alert(
        'Import nicht möglich',
        e instanceof ContactsDeniedError
          ? 'Die App darf deine Kontakte nicht lesen. Du kannst das in den iPhone-Einstellungen unter Kalender › Kontakte ändern.'
          : 'Der Kontakt konnte nicht gelesen werden.',
      );
      return null;
    }
  };
}
