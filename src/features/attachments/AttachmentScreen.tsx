/** One attachment: image or PDF preview, other files via the system; pin offline, delete. */
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { FormScreen } from '@/shared/ui/FormScreen';
import { ToggleRow } from '@/shared/ui/ToggleRow';

import { keepsOfflineCopies, openExternally, resolveAttachment } from './files';
import { formatBytes, isImage, type Attachment } from './logic';
import { PdfView } from './PdfView';
import { NotUploadedError } from './remote';

type Resolved = { id: string; uri: string } | { id: string; error: string };

function Preview({ attachment }: { attachment: Attachment }) {
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const viewable = isImage(attachment.mime_type) || attachment.mime_type === 'application/pdf';
  useEffect(() => {
    if (!viewable) return;
    let alive = true;
    resolveAttachment(attachment).then(
      (uri) => alive && setResolved({ id: attachment.id, uri }),
      (e: unknown) =>
        alive &&
        setResolved({
          id: attachment.id,
          error:
            e instanceof NotUploadedError
              ? 'Die Datei ist noch nicht hochgeladen. Sie erscheint, sobald das iPhone wieder online ist.'
              : 'Die Datei konnte nicht geladen werden. Ohne Netz sind nur offline gespeicherte Dateien verfügbar.',
        }),
    );
    return () => {
      alive = false;
    };
  }, [attachment, viewable]);

  if (!viewable) {
    return (
      <Button
        label="Datei öffnen"
        onPress={() =>
          void openExternally(attachment).catch((e: unknown) => console.warn('Opening failed', e))
        }
      />
    );
  }
  if (resolved === null || resolved.id !== attachment.id) return <ActivityIndicator color={colors.accent} />;
  if ('error' in resolved) return <AppText muted>{resolved.error}</AppText>;
  return isImage(attachment.mime_type) ? (
    <Image
      source={{ uri: resolved.uri }}
      contentFit="contain"
      style={styles.image}
      accessibilityLabel={attachment.file_name}
    />
  ) : (
    <PdfView uri={resolved.uri} title={attachment.file_name} />
  );
}

export function AttachmentScreen({ attachmentId }: { attachmentId: string }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const row = useData(['attachments'], ['attachment', attachmentId], () =>
    repos.attachments.get(attachmentId),
  );

  if (row.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Datei' }} />
        <ActivityIndicator color={colors.accent} />
      </FormScreen>
    );
  }
  const a = row.data;
  if (a === null || a.deleted_at !== null) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Datei' }} />
        <AppText>Diese Datei gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }

  async function remove() {
    if (a === null) return;
    pushUndo(`${a.file_name} gelöscht`, await repos.attachments.remove(a.id));
    router.back();
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: a.file_name }} />
      <Preview attachment={a} />
      <View style={styles.meta}>
        <AppText variant="label" muted>
          {formatBytes(a.size_bytes)} · {a.mime_type}
        </AppText>
      </View>
      {keepsOfflineCopies && (
        <ToggleRow
          label="Offline verfügbar"
          description="Immer auf diesem iPhone behalten (sonst nur bei Terminen in den nächsten 48 Stunden)."
          value={a.pinned_offline}
          onChange={(pinned) => void repos.attachments.setPinned(a.id, pinned)}
        />
      )}
      <Button label="Datei löschen" variant="secondary" onPress={() => void remove()} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 1, borderRadius: 12, backgroundColor: colors.surface2 },
  meta: { gap: space.xs },
});
