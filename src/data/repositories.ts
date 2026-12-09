import { randomUUID } from 'expo-crypto';

import { createAreaRepository } from '@/features/areas/repository';
import { createAttachmentRepository } from '@/features/attachments/repository';
import { createIcalRepository } from '@/features/ical/repository';
import { createEventRepository } from '@/features/calendar/eventsRepository';
import { createCheckinRepository } from '@/features/checkin/repository';
import { createHabitRepository } from '@/features/habits/repository';
import { createInboxRepository } from '@/features/inbox/repository';
import { createListRepository } from '@/features/lists/repository';
import { createNoteRepository } from '@/features/notes/repository';
import { createPeopleRepository } from '@/features/people/repository';
import { createReminderRepository } from '@/features/reminders/repository';
import { createSettingsRepository } from '@/features/settings/repository';
import { createTemplateRepository } from '@/features/templates/repository';
import { createTrashRepository } from '@/features/trash/repository';

import type { DataStore } from './DataStore';
import type { RepoContext } from './rows';

export function createRepositories(ctx: RepoContext) {
  return {
    ctx,
    areas: createAreaRepository(ctx),
    events: createEventRepository(ctx),
    reminders: createReminderRepository(ctx),
    inbox: createInboxRepository(ctx),
    habits: createHabitRepository(ctx),
    checkins: createCheckinRepository(ctx),
    lists: createListRepository(ctx),
    notes: createNoteRepository(ctx),
    people: createPeopleRepository(ctx),
    attachments: createAttachmentRepository(ctx),
    templates: createTemplateRepository(ctx),
    settings: createSettingsRepository(ctx),
    ical: createIcalRepository(ctx),
    trash: createTrashRepository(ctx),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;

export function appContext(store: DataStore): RepoContext {
  return { store, now: () => new Date(), newId: randomUUID };
}
