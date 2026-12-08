/** iPhone: writes the export to the cache folder and opens the share sheet (Dateien, AirDrop, …). */
import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

export async function saveExport(fileName: string, json: string): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(json);
  if (!(await isAvailableAsync())) throw new Error('Teilen ist auf diesem Gerät nicht verfügbar.');
  await shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Export sichern',
  });
}
