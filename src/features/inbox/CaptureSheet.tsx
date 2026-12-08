/**
 * Universal capture (PROMPT.md §13.2, Phase 1): one line with keyboard focus, "Speichern" puts it
 * into the inbox. Recognition of dates, tasks and #areas follows in Phase 2.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRepos } from '@/data/context';
import { colors, fonts, fontSize, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';

import { INBOX_MAX_LENGTH } from './repository';

export function CaptureSheet() {
  const repos = useRepos();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (text.trim() === '' || saving) return;
    setSaving(true);
    setError(null);
    try {
      await repos.inbox.add(text, Platform.OS === 'web' ? 'web' : 'app');
      router.back();
    } catch {
      setError('Speichern hat nicht geklappt. Bitte versuche es noch einmal.');
      setSaving(false);
    }
  }

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + space.lg }]}>
      <AppText variant="title">In die Inbox</AppText>
      <TextInput
        autoFocus
        value={text}
        onChangeText={setText}
        onSubmitEditing={() => void save()}
        returnKeyType="done"
        submitBehavior="submit"
        maxLength={INBOX_MAX_LENGTH}
        placeholder="Was möchtest du festhalten?"
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        accessibilityLabel="Eintrag für die Inbox"
        style={styles.input}
      />
      {error !== null && (
        <AppText variant="small" style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button label="Abbrechen" variant="secondary" onPress={() => router.back()} />
        </View>
        <View style={styles.flex}>
          <Button
            label="Speichern"
            loading={saving}
            disabled={text.trim() === ''}
            onPress={() => void save()}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: space.lg,
    gap: space.md,
    backgroundColor: colors.surface,
  },
  input: {
    minHeight: touchTarget,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  error: {
    color: colors.danger,
  },
  buttons: {
    flexDirection: 'row',
    gap: space.md,
  },
  flex: {
    flex: 1,
  },
});
