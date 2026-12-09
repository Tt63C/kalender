/** "Dateien" on events, iCloud events, areas, notes and lists (PROMPT.md §7.13). */
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { ChoiceDialog } from '@/shared/ui/ChoiceDialog';
import { FileText, Image, Pin } from '@/shared/ui/icons';

import { addAttachment, FileTooLargeError } from './files';
import { formatBytes, isImage, type Attachment } from './logic';
import { PermissionDeniedError, pickFile, type PickSource } from './pick';
import type { AttachmentOwner } from './repository';

const SOURCES: { value: PickSource; label: string }[] = [
  { value: 'file', label: 'Datei' },
  { value: 'library', label: 'Foto aus der Mediathek' },
  ...(Platform.OS === 'web' ? [] : [{ value: 'camera' as const, label: 'Foto aufnehmen' }]),
];

function errorText(error: unknown): string {
  if (error instanceof FileTooLargeError)
    return 'Die Datei ist größer als 50 MB und kann nicht angehängt werden.';
  if (error instanceof PermissionDeniedError)
    return 'Die App darf die Kamera nicht nutzen. Du kannst das in den iPhone-Einstellungen unter Kalender ändern.';
  return 'Die Datei konnte nicht angehängt werden. Bitte versuche es erneut.';
}

export function AttachmentRow({ attachment }: { attachment: Attachment }) {
  const Icon = isImage(attachment.mime_type) ? Image : FileText;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/attachment/[id]', params: { id: attachment.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Icon color={colors.textMuted} size={18} />
      <View style={styles.rowText}>
        <AppText numberOfLines={1}>{attachment.file_name}</AppText>
        <AppText variant="label" muted>
          {formatBytes(attachment.size_bytes)}
        </AppText>
      </View>
      {attachment.pinned_offline && (
        <Pin color={colors.accent} size={16} accessibilityLabel="Offline angeheftet" />
      )}
    </Pressable>
  );
}

export function AttachmentsCard({ owner }: { owner: AttachmentOwner }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const files = useData(['attachments'], ['attachments', owner.type, owner.ref], () =>
    repos.attachments.forOwner(owner),
  );
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(source: PickSource) {
    setChoosing(false);
    setError(null);
    try {
      const picked = await pickFile(source);
      if (picked === null) return;
      setBusy(true);
      pushUndo(`${picked.name} angehängt`, await addAttachment(repos, owner, picked));
    } catch (e) {
      console.warn('Adding an attachment failed', e);
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Dateien">
      {(files.data ?? []).map((a) => (
        <AttachmentRow key={a.id} attachment={a} />
      ))}
      {error !== null && <AppText variant="small">{error}</AppText>}
      <Button label="Datei anhängen" variant="secondary" loading={busy} onPress={() => setChoosing(true)} />
      <ChoiceDialog
        visible={choosing}
        title="Datei anhängen"
        choices={SOURCES.map((s) => ({ ...s, variant: 'secondary' as const }))}
        onChoose={(value) => void add(value)}
        onCancel={() => setChoosing(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  rowText: { flex: 1, gap: 2 },
  pressed: { opacity: 0.6 },
});
