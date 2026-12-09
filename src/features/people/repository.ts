/**
 * People (PROMPT.md §7.12) and their links to events (`event_people`, app events by id, iCloud events per
 * series by external id). Link ids are derived from (target, person), so the same link from iPhone and PC
 * is one row. Deleting a person deletes its links with the same timestamp (they come back together).
 */
import { baseColumns, commit, load, touched, write, type ChangeSet, type RepoContext } from '@/data/rows';
import { stableId } from '@/data/stableId';
import type { Row } from '@/data/types';
import type { EVENT_TARGET_TYPES } from '@/shared/models/enums';

export type Person = Row<'people'>;
export type EventPerson = Row<'event_people'>;
export type EventTarget = { type: (typeof EVENT_TARGET_TYPES)[number]; ref: string };
export type PersonInput = Pick<Person, 'name' | 'emails' | 'phones' | 'role' | 'notes'>;
export type ImportedContact = PersonInput & { deviceContactId: string };

const clean = (input: PersonInput): PersonInput => ({
  name: input.name.trim().slice(0, 200),
  emails: [...new Set(input.emails.map((e) => e.trim()).filter((e) => e !== ''))],
  phones: [...new Set(input.phones.map((p) => p.trim()).filter((p) => p !== ''))],
  role: input.role?.trim() ? input.role.trim().slice(0, 200) : null,
  notes: input.notes?.trim() ? input.notes.trim() : null,
});

export function createPeopleRepository(ctx: RepoContext) {
  const linkId = (target: EventTarget, personId: string) =>
    stableId(ctx.store.userId, 'event_person', `${target.type}|${target.ref}|${personId}`);

  return {
    async list(text = ''): Promise<Person[]> {
      const query = text.trim();
      const rows = await ctx.store.list('people', {
        ...(query !== '' ? { search: { columns: ['name', 'role'], text: query } } : {}),
      });
      return rows.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    },

    get(id: string): Promise<Person | null> {
      return ctx.store.get('people', id);
    },

    async create(
      input: PersonInput,
      deviceContactId: string | null = null,
    ): Promise<{ id: string; changes: ChangeSet }> {
      const row: Person = { ...baseColumns(ctx), ...clean(input), device_contact_id: deviceContactId };
      return { id: row.id, changes: await commit(ctx, [write('people', row)]) };
    },

    async update(id: string, input: PersonInput): Promise<ChangeSet> {
      const row = await load(ctx, 'people', id);
      return commit(ctx, [write('people', touched(ctx, row, clean(input)))]);
    },

    /**
     * Adds an iPhone contact. If it was imported before, the existing person is returned; new emails and
     * phone numbers are added, nothing typed in the app is overwritten.
     */
    async importContact(
      contact: ImportedContact,
    ): Promise<{ id: string; created: boolean; changes: ChangeSet }> {
      const [existing] = await ctx.store.list('people', {
        eq: { device_contact_id: contact.deviceContactId },
      });
      if (existing === undefined) {
        const { id, changes } = await createFromContact(contact);
        return { id, created: true, changes };
      }
      const merged = clean({
        ...existing,
        emails: [...existing.emails, ...contact.emails],
        phones: [...existing.phones, ...contact.phones],
        role: existing.role ?? contact.role,
      });
      const changed =
        merged.emails.length !== existing.emails.length ||
        merged.phones.length !== existing.phones.length ||
        merged.role !== existing.role;
      const changes = changed
        ? await commit(ctx, [write('people', touched(ctx, existing, merged))])
        : { entries: [] };
      return { id: existing.id, created: false, changes };
    },

    async remove(id: string): Promise<ChangeSet> {
      const ts = ctx.now().toISOString();
      const row = await load(ctx, 'people', id);
      const links = await ctx.store.list('event_people', { eq: { person_id: id } });
      return commit(ctx, [
        write('people', { ...row, deleted_at: ts, updated_at: ts }),
        ...links.map((l) => write('event_people', { ...l, deleted_at: ts, updated_at: ts })),
      ]);
    },

    /** People linked to an event, by name. */
    async forTarget(target: EventTarget): Promise<Person[]> {
      const links = await ctx.store.list('event_people', {
        eq: { target_type: target.type, target_ref: target.ref },
      });
      const people = await Promise.all(links.map((l) => ctx.store.get('people', l.person_id)));
      return people
        .filter((p): p is Person => p !== null && p.deleted_at === null)
        .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    },

    /** Events a person is linked to. */
    linksOf(personId: string): Promise<EventPerson[]> {
      return ctx.store.list('event_people', { eq: { person_id: personId } });
    },

    async link(target: EventTarget, personId: string): Promise<ChangeSet> {
      const id = linkId(target, personId);
      const existing = await ctx.store.get('event_people', id);
      if (existing !== null && existing.deleted_at === null) return { entries: [] };
      const row: EventPerson =
        existing === null
          ? { ...baseColumns(ctx), id, target_type: target.type, target_ref: target.ref, person_id: personId }
          : touched(ctx, existing, { deleted_at: null });
      return commit(ctx, [write('event_people', row)]);
    },

    async unlink(target: EventTarget, personId: string): Promise<ChangeSet> {
      const existing = await ctx.store.get('event_people', linkId(target, personId));
      if (existing === null || existing.deleted_at !== null) return { entries: [] };
      const ts = ctx.now().toISOString();
      return commit(ctx, [write('event_people', { ...existing, deleted_at: ts, updated_at: ts })]);
    },
  };

  async function createFromContact(contact: ImportedContact) {
    const row: Person = {
      ...baseColumns(ctx),
      ...clean(contact),
      device_contact_id: contact.deviceContactId,
    };
    return { id: row.id, changes: await commit(ctx, [write('people', row)]) };
  }
}

export type PeopleRepository = ReturnType<typeof createPeopleRepository>;
