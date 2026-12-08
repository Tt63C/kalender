/**
 * Globale Suche, Phase 1: Termine – eigene und iCloud (PROMPT.md §13.7). Results grouped by type,
 * matches highlighted, recent searches kept on the device.
 */
import { router, Stack } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { formatTime } from '@/features/calendar/items';
import { colors, fonts, fontSize, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Clock, Search } from '@/shared/ui/icons';
import { formatLongDate } from '@/shared/utils/date';

import { highlight, tokens, type SearchResult } from './query';
import { useRecentSearchStore } from './recentStore';
import { buildResults, searchWindow } from './search';
import { findAppEvents, loadIcloud } from './sources';

const GROUP_TITLES: Record<SearchResult['group'], string> = {
  events: 'Termine',
  icloud: 'iCloud-Termine',
};

function Highlighted({ text, query, muted }: { text: string; query: string; muted?: boolean }) {
  return (
    <AppText muted={muted} numberOfLines={2}>
      {highlight(text, query).map((s, i) => (
        <AppText key={i} muted={muted} style={s.match ? styles.match : undefined}>
          {s.text}
        </AppText>
      ))}
    </AppText>
  );
}

function ResultRow({ result, query, onOpen }: { result: SearchResult; query: string; onOpen: () => void }) {
  const when = result.allDay ? 'ganztägig' : `${formatTime(result.start)}–${formatTime(result.end)}`;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.bar, { backgroundColor: result.color ?? colors.line }]} />
      <View style={styles.rowText}>
        <Highlighted text={result.title} query={query} />
        <AppText variant="small" muted>
          {formatLongDate(result.start)} · {when}
          {result.recurring ? ' · Serie' : ''}
        </AppText>
        {result.location !== null && result.location !== '' && (
          <AppText variant="small" muted numberOfLines={1}>
            {highlight(result.location, query).map((s, i) => (
              <AppText key={i} variant="small" muted style={s.match ? styles.match : undefined}>
                {s.text}
              </AppText>
            ))}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

export function SearchScreen() {
  const repos = useRepos();
  const [now] = useState(() => new Date());
  const [text, setText] = useState('');
  const query = useDeferredValue(text.trim());
  const { recent, remember, clear } = useRecentSearchStore();

  // iCloud events of the search window, loaded once (EventKit on the iPhone, mirror on the PC).
  const icloud = useData(['calendar_mappings', 'external_event_mirror'], ['search-icloud'], () =>
    loadIcloud(repos, searchWindow(now)),
  );
  const results = useData(
    ['events', 'areas', 'calendar_mappings', 'external_event_meta'],
    ['search', query, icloud.data?.length ?? -1],
    async () => {
      if (tokens(query).length === 0) return [];
      const [events, areas, mappings, meta] = await Promise.all([
        findAppEvents(repos, query),
        repos.areas.list({ includeArchived: true }),
        repos.ical.listMappings(),
        repos.ical.listMeta(),
      ]);
      return buildResults(query, events, icloud.data ?? [], { areas, mappings, meta, now });
    },
  );

  const open = (result: SearchResult) => {
    remember(query);
    router.push(result.url as Parameters<typeof router.push>[0]);
  };

  const list = results.data ?? [];
  const searching = tokens(query).length > 0;
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Suche' }} />
      <View style={styles.searchBar}>
        <Search color={colors.textMuted} size={20} />
        <TextInput
          accessibilityLabel="Suchbegriff"
          autoFocus
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => remember(text)}
          placeholder="Termine suchen"
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={styles.input}
        />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!searching && recent.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText variant="small" muted>
                Zuletzt gesucht
              </AppText>
              <Button label="Löschen" variant="secondary" onPress={clear} />
            </View>
            {recent.map((r) => (
              <Pressable
                key={r}
                accessibilityRole="button"
                onPress={() => setText(r)}
                style={({ pressed }) => [styles.recent, pressed && styles.pressed]}
              >
                <Clock color={colors.textMuted} size={18} />
                <AppText>{r}</AppText>
              </Pressable>
            ))}
          </View>
        )}
        {!searching && recent.length === 0 && (
          <EmptyState
            icon={Search}
            title="Termine finden"
            message="Suche nach Titel, Ort oder Notiz – in deinen Terminen und in iCloud (ein Jahr zurück und voraus)."
          />
        )}
        {searching && results.loading && list.length === 0 && <ActivityIndicator color={colors.accent} />}
        {results.error !== null && (
          <AppText style={{ color: colors.danger }}>Suche fehlgeschlagen: {results.error.message}</AppText>
        )}
        {icloud.error !== null && (
          <AppText variant="small" muted>
            iCloud-Termine konnten nicht geladen werden: {icloud.error.message}
          </AppText>
        )}
        {searching && !results.loading && list.length === 0 && results.error === null && (
          <AppText muted>Nichts gefunden für „{query}“.</AppText>
        )}
        {(['events', 'icloud'] as const).map((group) => {
          const inGroup = list.filter((r) => r.group === group);
          if (inGroup.length === 0) return null;
          return (
            <View key={group} style={styles.section}>
              <AppText variant="small" muted>
                {GROUP_TITLES[group]} · {inGroup.length}
              </AppText>
              <View style={styles.card}>
                {inGroup.map((r, i) => (
                  <View key={r.key} style={i > 0 ? styles.divider : undefined}>
                    <ResultRow result={r} query={query} onOpen={() => open(r)} />
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    margin: space.lg,
    marginBottom: 0,
    paddingHorizontal: space.md,
    minHeight: touchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  input: {
    flex: 1,
    minHeight: touchTarget,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  content: {
    padding: space.lg,
    gap: space.lg,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  section: {
    gap: space.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touchTarget,
  },
  card: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.md,
    minHeight: touchTarget + space.lg,
  },
  bar: {
    width: 4,
    borderRadius: 2,
  },
  rowText: {
    flex: 1,
    gap: space.xs,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  pressed: {
    opacity: 0.8,
  },
  match: {
    color: colors.accent,
    fontFamily: fonts.bold,
  },
});
