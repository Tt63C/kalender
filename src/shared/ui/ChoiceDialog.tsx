/** Modal with a question and a few buttons (e.g. "Nur dieser / folgende / alle"). No system alert. */
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/shared/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export type Choice<T extends string> = {
  value: T;
  label: string;
  variant?: 'primary' | 'secondary' | 'danger';
};

type ChoiceDialogProps<T extends string> = {
  visible: boolean;
  title: string;
  message?: string;
  choices: Choice<T>[];
  onChoose: (value: T) => void;
  onCancel: () => void;
};

export function ChoiceDialog<T extends string>({
  visible,
  title,
  message,
  choices,
  onChoose,
  onCancel,
}: ChoiceDialogProps<T>) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable accessibilityLabel="Abbrechen" style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.card} accessibilityViewIsModal>
          <AppText variant="title">{title}</AppText>
          {message !== undefined && <AppText muted>{message}</AppText>}
          <View style={styles.buttons}>
            {choices.map((c) => (
              <Button
                key={c.value}
                label={c.label}
                variant={c.variant ?? 'secondary'}
                onPress={() => onChoose(c.value)}
              />
            ))}
            <Button label="Abbrechen" variant="secondary" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    padding: space.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  buttons: {
    gap: space.sm,
  },
});
