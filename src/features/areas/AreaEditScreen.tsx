/**
 * Create or edit an area (PROMPT.md §7.1): name, color (12-color palette), icon, scope,
 * film module, default occasion. Areas are archived instead of deleted.
 */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useUndoStore } from '@/features/undo/undoStore';
import { OCCASIONS } from '@/shared/models/enums';
import { areaColors, colors, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { FormScreen } from '@/shared/ui/FormScreen';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';
import { ToggleRow } from '@/shared/ui/ToggleRow';

import { AREA_ICONS, type AreaIconKey } from './icons';
import { OCCASION_LABELS, SCOPE_LABELS } from './labels';
import type { AreaInput } from './repository';

const EMPTY: AreaInput = {
  name: '',
  color: areaColors[0].hex,
  icon: 'star',
  scope: 'private',
  film_enabled: false,
  default_occasion: 'casual',
};

export function AreaEditScreen({ areaId }: { areaId: string | undefined }) {
  const repos = useRepos();
  const existing = useData(['areas'], ['area', areaId], () =>
    areaId === undefined ? Promise.resolve(null) : repos.areas.get(areaId),
  );
  if (areaId !== undefined && existing.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Bereich bearbeiten' }} />
        {existing.error !== null ? (
          <AppText>Der Bereich konnte nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }
  const area = existing.data ?? null;
  if (areaId !== undefined && area === null) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Bereich bearbeiten' }} />
        <AppText>Diesen Bereich gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }
  const initial: AreaInput =
    area === null
      ? EMPTY
      : {
          name: area.name,
          color: area.color,
          icon: area.icon,
          scope: area.scope,
          film_enabled: area.film_enabled,
          default_occasion: area.default_occasion,
        };
  return (
    <AreaForm key={area?.id ?? 'new'} areaId={areaId} initial={initial} archived={area?.archived === true} />
  );
}

function AreaForm({
  areaId,
  initial,
  archived,
}: {
  areaId: string | undefined;
  initial: AreaInput;
  archived: boolean;
}) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [form, setForm] = useState<AreaInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof AreaInput>(key: K, value: AreaInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  async function save() {
    if (form.name.trim() === '') {
      setError('Bitte gib einen Namen ein.');
      return;
    }
    setSaving(true);
    try {
      if (areaId === undefined) {
        const { id } = await repos.areas.create(form);
        router.replace({ pathname: '/area/[id]', params: { id } });
      } else {
        pushUndo('Bereich geändert', await repos.areas.update(areaId, form));
        router.back();
      }
    } catch {
      setError('Speichern hat nicht geklappt. Bitte versuche es noch einmal.');
      setSaving(false);
    }
  }

  async function toggleArchive() {
    if (areaId === undefined) return;
    pushUndo(
      archived ? 'Bereich wiederhergestellt' : 'Bereich archiviert',
      await repos.areas.setArchived(areaId, !archived),
    );
    router.navigate('/');
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: areaId === undefined ? 'Neuer Bereich' : 'Bereich bearbeiten' }} />
      <TextField
        label="Name"
        value={form.name}
        onChangeText={(v) => {
          set('name', v);
          setError(null);
        }}
        error={error}
        maxLength={100}
        autoFocus={areaId === undefined}
        placeholder="z. B. Kunde X oder Sport"
      />

      <Card title="Farbe">
        <View style={styles.grid} accessibilityRole="radiogroup">
          {areaColors.map((c) => (
            <Pressable
              key={c.key}
              accessibilityRole="radio"
              accessibilityLabel={c.label}
              accessibilityState={{ checked: form.color === c.hex }}
              onPress={() => set('color', c.hex)}
              style={[
                styles.swatch,
                { backgroundColor: c.hex },
                form.color === c.hex && styles.swatchSelected,
              ]}
            />
          ))}
        </View>
      </Card>

      <Card title="Symbol">
        <View style={styles.grid} accessibilityRole="radiogroup">
          {(Object.keys(AREA_ICONS) as AreaIconKey[]).map((key) => {
            const { icon: Icon, label } = AREA_ICONS[key];
            const selected = form.icon === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: selected }}
                onPress={() => set('icon', key)}
                style={[styles.iconCell, selected && { borderColor: form.color }]}
              >
                <Icon color={selected ? form.color : colors.textMuted} size={22} />
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card title="Einordnung">
        <AppText variant="small" muted>
          Bestimmt, ob der Bereich im Modus „Arbeit“ oder „Privat“ erscheint.
        </AppText>
        <SegmentedControl
          accessibilityLabel="Arbeit oder Privat"
          options={(['work', 'private'] as const).map((s) => ({ value: s, label: SCOPE_LABELS[s] }))}
          value={form.scope}
          onChange={(v) => set('scope', v)}
        />
        <ToggleRow
          label="Film-Modul"
          description="Optionen, Call-Time, Wrap und Drehtage für Termine in diesem Bereich."
          value={form.film_enabled}
          onChange={(v) => set('film_enabled', v)}
        />
        <AppText variant="small" muted>
          Standard-Anlass für Outfit-Vorschläge
        </AppText>
        <SegmentedControl
          accessibilityLabel="Standard-Anlass"
          options={OCCASIONS.map((o) => ({ value: o, label: OCCASION_LABELS[o] }))}
          value={form.default_occasion}
          onChange={(v) => set('default_occasion', v)}
        />
      </Card>

      <Button label="Speichern" loading={saving} onPress={() => void save()} />
      {areaId !== undefined && (
        <Button
          label={archived ? 'Wiederherstellen' : 'Archivieren'}
          variant="secondary"
          onPress={() => void toggleArchive()}
        />
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
  },
  swatch: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  swatchSelected: {
    borderColor: colors.text,
  },
  iconCell: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: 2,
    borderColor: 'transparent',
  },
});
