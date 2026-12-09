/** "Vorlagen" in the settings (PROMPT.md §13.4): list, edit, create. None are preinstalled. */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';

export function TemplatesCard() {
  const repos = useRepos();
  const data = useData(['templates', 'areas'], ['templates-card'], async () => {
    const [templates, areas] = await Promise.all([
      repos.templates.list(),
      repos.areas.list({ includeArchived: true }),
    ]);
    return { templates, areas: new Map(areas.map((a) => [a.id, a])) };
  });
  const templates = data.data?.templates ?? [];
  return (
    <Card title="Vorlagen">
      {templates.length === 0 && (
        <AppText muted>
          Noch keine. Speichere einen Termin mit „Als Vorlage speichern“ oder lege hier eine an.
        </AppText>
      )}
      {templates.map((t) => {
        const area = data.data?.areas.get(t.area_id);
        return (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/template-edit', params: { id: t.id } })}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.dot, { backgroundColor: area?.color ?? colors.textMuted }]} />
            <View style={styles.text}>
              <AppText numberOfLines={1}>{t.title}</AppText>
              <AppText variant="label" muted>
                {[
                  area?.name,
                  t.default_start,
                  t.checklist_items.length > 0 ? `${t.checklist_items.length} Punkte` : null,
                ]
                  .filter((v) => v != null)
                  .join(' · ')}
              </AppText>
            </View>
          </Pressable>
        );
      })}
      <Button label="Neue Vorlage" variant="secondary" onPress={() => router.push('/template-edit')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  text: { flex: 1, gap: 2 },
  pressed: { opacity: 0.6 },
});
