/**
 * Person page (PROMPT.md §7.12): role, quick actions per number/address (Anrufen, WhatsApp, Mail),
 * note, upcoming and past shared appointments, linked notes. No "lange nicht gesprochen" reminders.
 */
import { router, Stack } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import type { CalendarItem } from '@/features/calendar/items';
import { formatTime } from '@/features/calendar/items';
import { openItem } from '@/features/calendar/ui/openItem';
import { LinkedNotes } from '@/features/notes/LinkedNotes';
import { gatherItems } from '@/features/reminders/gatherItems';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { FormScreen } from '@/shared/ui/FormScreen';
import { IconButton } from '@/shared/ui/IconButton';
import { Mail, MessageCircle, Pencil, Phone, type LucideIcon } from '@/shared/ui/icons';
import { formatLongDate } from '@/shared/utils/date';
import { addDays, startOfDay, today } from '@/shared/utils/wallTime';

import { mailUrl, telUrl, whatsappUrl } from './actions';
import { initials } from './PeopleScreen';
import { personEvents } from './personEvents';

const RANGE_DAYS = 365;

function Action({ icon: Icon, label, url }: { icon: LucideIcon; label: string; url: string | null }) {
  if (url === null) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => void Linking.openURL(url)}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <Icon color={colors.accent} size={18} />
    </Pressable>
  );
}

function EventLine({ item }: { item: CalendarItem }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openItem(item)}
      style={({ pressed }) => [styles.event, pressed && styles.pressed]}
    >
      <View style={[styles.eventBar, { backgroundColor: item.color }]} />
      <View style={styles.eventText}>
        <AppText numberOfLines={1}>{item.title === '' ? 'Termin' : item.title}</AppText>
        <AppText variant="label" muted>
          {formatLongDate(item.start)}
          {item.allDay ? '' : ` · ${formatTime(item.start)}`}
        </AppText>
      </View>
    </Pressable>
  );
}

export function PersonScreen({ personId }: { personId: string }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const person = useData(['people'], ['person', personId], () => repos.people.get(personId));
  const events = useData(
    ['event_people', 'events', 'external_event_meta'],
    ['person-events', personId],
    async () => {
      const day = today();
      const [links, items] = await Promise.all([
        repos.people.linksOf(personId),
        gatherItems(repos, {
          start: startOfDay(addDays(day, -RANGE_DAYS)),
          end: startOfDay(addDays(day, RANGE_DAYS)),
        }),
      ]);
      return { links, items };
    },
  );
  const shared = useMemo(
    () => (events.data === undefined ? null : personEvents(events.data.items, events.data.links, new Date())),
    [events.data],
  );

  if (person.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Person' }} />
        {person.error !== null ? (
          <AppText>Die Person konnte nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }
  const p = person.data;
  if (p === null || p.deleted_at !== null) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Person' }} />
        <AppText>Diese Person gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }

  async function remove() {
    if (p === null) return;
    pushUndo(`${p.name} gelöscht`, await repos.people.remove(p.id));
    router.back();
  }

  return (
    <FormScreen>
      <Stack.Screen
        options={{
          title: p.name,
          headerRight: () => (
            <IconButton
              icon={Pencil}
              accessibilityLabel="Person bearbeiten"
              onPress={() => router.push({ pathname: '/person-edit', params: { id: p.id } })}
            />
          ),
        }}
      />
      <View style={styles.head}>
        <View style={styles.avatar}>
          <AppText variant="title" style={styles.avatarText}>
            {initials(p.name)}
          </AppText>
        </View>
        <View style={styles.headText}>
          <AppText variant="title">{p.name}</AppText>
          {p.role !== null && <AppText muted>{p.role}</AppText>}
        </View>
      </View>

      {(p.phones.length > 0 || p.emails.length > 0) && (
        <Card title="Kontakt">
          {p.phones.map((phone) => (
            <View key={phone} style={styles.contactRow}>
              <AppText selectable style={styles.contactValue}>
                {phone}
              </AppText>
              <Action icon={Phone} label={`${phone} anrufen`} url={telUrl(phone)} />
              <Action icon={MessageCircle} label={`WhatsApp an ${phone}`} url={whatsappUrl(phone)} />
            </View>
          ))}
          {p.emails.map((email) => (
            <View key={email} style={styles.contactRow}>
              <AppText selectable style={styles.contactValue}>
                {email}
              </AppText>
              <Action icon={Mail} label={`Mail an ${email}`} url={mailUrl(email)} />
            </View>
          ))}
        </Card>
      )}

      {p.notes !== null && (
        <Card title="Notiz">
          <AppText selectable>{p.notes}</AppText>
        </Card>
      )}

      <Card title="Gemeinsame Termine">
        {shared === null ? (
          <ActivityIndicator color={colors.accent} />
        ) : shared.upcoming.length === 0 && shared.past.length === 0 ? (
          <AppText muted>Noch keine. Verknüpfe die Person in einem Termin unter „Personen“.</AppText>
        ) : (
          <>
            {shared.upcoming.length > 0 && (
              <AppText variant="label" muted>
                KOMMEND
              </AppText>
            )}
            {shared.upcoming.map((item) => (
              <EventLine key={item.key} item={item} />
            ))}
            {shared.past.length > 0 && (
              <AppText variant="label" muted>
                VERGANGEN
              </AppText>
            )}
            {shared.past.map((item) => (
              <EventLine key={item.key} item={item} />
            ))}
          </>
        )}
      </Card>

      <LinkedNotes target={{ type: 'person', ref: p.id }} />
      <Button label="Person löschen" variant="secondary" onPress={() => void remove()} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
  },
  avatarText: { color: colors.accent },
  headText: { flex: 1, gap: 2 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  contactValue: { flex: 1 },
  action: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
  },
  pressed: { opacity: 0.6 },
  event: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  eventBar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  eventText: { flex: 1, gap: 2 },
});
