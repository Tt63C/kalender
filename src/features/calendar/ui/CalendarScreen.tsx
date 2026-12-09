/**
 * Calendar (PROMPT.md §7.2): Tag, 3 Tage, Woche, Monat, Agenda. Swipe or arrows page through
 * periods, "Heute" jumps back. Desktop shortcuts (§7.17): N new, T today, 1–5 view, / search.
 */
import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { passesOnlyFix } from '@/features/film/logic';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { useModeStore } from '@/features/areas/modeStore';
import { FLOATING_BAR_HEIGHT, MainScreen } from '@/features/navigation/MainScreen';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { IconButton } from '@/shared/ui/IconButton';
import { CalendarDays, ChevronLeft, ChevronRight } from '@/shared/ui/icons';
import { Chip, ChipRow } from '@/shared/ui/Chip';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { addDays, type Day } from '@/shared/utils/wallTime';

import { useCalendarItems } from '../useCalendarItems';
import { useCalendarViewStore } from '../viewStore';
import { AGENDA_PAGE_DAYS, CALENDAR_VIEWS, shiftAnchor, VIEW_LABELS, viewTitle, visibleDays } from '../views';

import { AgendaList } from './AgendaList';
import { MonthGrid } from './MonthGrid';
import { openNewEvent } from './openItem';
import { TimeGrid } from './TimeGrid';

const SWIPE_DISTANCE = 60;

function useDesktopShortcuts(handlers: Record<string, () => void>) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target !== null &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const handler = handlers[e.key.toLowerCase()];
      if (handler !== undefined) {
        e.preventDefault();
        handler();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handlers]);
}

export function CalendarScreen() {
  const mode = useModeStore((s) => s.mode);
  const { view, anchor, onlyFix, setView, setAnchor, setOnlyFix, goToToday } = useCalendarViewStore();
  const repos = useRepos();
  const filmAreas = useData(['areas'], ['areas-film'], async () =>
    (await repos.areas.list()).some((a) => a.film_enabled),
  );
  const [agendaPages, setAgendaPages] = useState(1);

  const days = useMemo(() => {
    if (view !== 'agenda') return visibleDays(view, anchor);
    return Array.from({ length: AGENDA_PAGE_DAYS * agendaPages }, (_, i) => addDays(anchor, i));
  }, [view, anchor, agendaPages]);
  const loaded = useCalendarItems(days, mode);
  const { error } = loaded;
  const items = useMemo(
    () => (onlyFix ? loaded.items.filter((i) => passesOnlyFix(i.filmStatus, true)) : loaded.items),
    [loaded.items, onlyFix],
  );

  const page = (direction: 1 | -1) => {
    setAgendaPages(1);
    setAnchor(shiftAnchor(view, anchor, direction));
  };
  const showDay = (day: Day) => {
    setAnchor(day);
    setView('day');
  };

  const shortcuts = useMemo(
    () => ({
      n: () => openNewEvent(),
      t: goToToday,
      '/': () => router.push('/search'),
      ...Object.fromEntries(CALENDAR_VIEWS.map((v, i) => [String(i + 1), () => setView(v)])),
    }),
    [goToToday, setView],
  );
  useDesktopShortcuts(shortcuts);

  const swipe = usePanGesture({
    activeOffsetX: [-24, 24],
    failOffsetY: [-16, 16],
    runOnJS: true,
    onDeactivate: (e) => {
      if (e.canceled) return;
      if (e.translationX <= -SWIPE_DISTANCE) page(1);
      else if (e.translationX >= SWIPE_DISTANCE) page(-1);
    },
  });

  const toolbar = (
    <View style={styles.toolbar}>
      <SegmentedControl
        accessibilityLabel="Ansicht"
        options={CALENDAR_VIEWS.map((v) => ({ value: v, label: VIEW_LABELS[v] }))}
        value={view}
        onChange={(v) => {
          setAgendaPages(1);
          setView(v);
        }}
      />
      <View style={styles.nav}>
        <IconButton icon={ChevronLeft} accessibilityLabel="Zurück" onPress={() => page(-1)} />
        <AppText variant="bodyStrong" style={styles.title} numberOfLines={1}>
          {viewTitle(view, anchor)}
        </AppText>
        <Button label="Heute" variant="secondary" onPress={goToToday} />
        <IconButton icon={ChevronRight} accessibilityLabel="Weiter" onPress={() => page(1)} />
      </View>
      {(filmAreas.data === true || onlyFix) && (
        <ChipRow>
          <Chip label="Nur Fix" selected={onlyFix} onPress={() => setOnlyFix(!onlyFix)} />
        </ChipRow>
      )}
    </View>
  );

  let content;
  if (view === 'month') {
    content = <MonthGrid days={days} month={anchor.slice(0, 7)} items={items} onSelectDay={showDay} />;
  } else if (view === 'agenda') {
    content = (
      <ScrollView contentContainerStyle={[styles.agenda, { paddingBottom: FLOATING_BAR_HEIGHT * 2 }]}>
        <AgendaList
          days={days}
          items={items}
          empty={
            <EmptyState
              icon={CalendarDays}
              title="Keine Termine"
              message={`In den nächsten ${days.length} Tagen ist nichts geplant.`}
              action={<Button label="Termin anlegen" onPress={() => openNewEvent()} />}
            />
          }
          footer={
            <Button
              label={`Weitere ${AGENDA_PAGE_DAYS} Tage`}
              variant="secondary"
              onPress={() => setAgendaPages((p) => p + 1)}
            />
          }
        />
      </ScrollView>
    );
  } else {
    content = <TimeGrid days={days} items={items} />;
  }

  return (
    <MainScreen title="Kalender" toolbar={toolbar} scroll={false}>
      {error !== null && (
        <AppText style={styles.error}>Termine konnten nicht geladen werden: {error.message}</AppText>
      )}
      <GestureDetector gesture={swipe}>
        <View style={styles.content}>{content}</View>
      </GestureDetector>
    </MainScreen>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    gap: space.sm,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: space.sm,
    paddingBottom: space.sm,
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
  },
  agenda: {
    padding: space.sm,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  error: {
    color: colors.danger,
    paddingHorizontal: space.lg,
  },
});
