/**
 * `kalender://capture?text=…` (PROMPT.md §13.3): saves the text into the inbox right away (source
 * "shortcut"), shows a short confirmation and closes itself.
 */
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRepos } from '@/data/context';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { CircleCheck } from '@/shared/ui/icons';

const CLOSE_AFTER_MS = 1500;

export function closeCapture() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function QuickCapture({ text }: { text: string }) {
  const repos = useRepos();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<'saving' | 'saved' | 'failed'>('saving');
  const savedText = useRef<string | null>(null);

  useEffect(() => {
    // One save per text, also if the effect runs twice.
    if (savedText.current === text) return;
    savedText.current = text;
    let timer: ReturnType<typeof setTimeout> | null = null;
    repos.inbox
      .add(text, 'shortcut')
      .then(() => {
        setState('saved');
        timer = setTimeout(closeCapture, CLOSE_AFTER_MS);
      })
      .catch((error: unknown) => {
        console.error('Quick capture failed', error);
        setState('failed');
      });
    return () => {
      if (timer !== null) clearTimeout(timer);
    };
  }, [repos, text]);

  return (
    <View
      style={[styles.container, { paddingBottom: insets.bottom + space.lg }]}
      accessibilityLiveRegion="polite"
    >
      {state === 'failed' ? (
        <>
          <AppText variant="title">Nicht gespeichert</AppText>
          <AppText muted>Der Text konnte nicht in die Inbox gelegt werden.</AppText>
          <Button label="Schließen" variant="secondary" onPress={closeCapture} />
        </>
      ) : (
        <View style={styles.row}>
          <CircleCheck color={state === 'saved' ? colors.accent : colors.textMuted} size={24} />
          <View style={styles.text}>
            <AppText variant="title">{state === 'saved' ? 'In der Inbox' : 'Speichert …'}</AppText>
            <AppText muted numberOfLines={3}>
              {text}
            </AppText>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, gap: space.md, backgroundColor: colors.surface },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  text: { flex: 1, gap: space.xs },
});
