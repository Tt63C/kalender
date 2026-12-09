/**
 * Synced user settings (PROMPT.md §5 `settings`, §7.16). Each key has a zod schema and a default;
 * invalid or missing values fall back to the default. Row ids are derived from the key (stableId),
 * so iPhone and PC write the same row.
 */
import { z } from 'zod';

import { commit, write, type ChangeSet, type RepoContext } from '@/data/rows';
import { stableId } from '@/data/stableId';
import { DEFAULT_CHECKIN_SETTINGS } from '@/features/checkin/time';
import { TRAVEL_MODES } from '@/shared/models/enums';
import { clockTime } from '@/shared/models/tables';

const minutes = z
  .int()
  .min(0)
  .max(24 * 60);

export const SETTING_DEFINITIONS = {
  /** §13.12: default means of travel for new appointments. */
  default_travel_mode: { schema: z.enum(TRAVEL_MODES), defaultValue: 'car' as const },
  /** §13.12 / §7.4: manual travel time per means of travel (standard 30 min). */
  travel_minutes_by_mode: {
    schema: z.strictObject({ car: minutes, transit: minutes, bike: minutes, walk: minutes }),
    defaultValue: { car: 30, transit: 30, bike: 30, walk: 30 },
  },
  /** §7.3: reminders preselected for new appointments (minutes before start). */
  default_reminders: { schema: z.array(minutes).max(10), defaultValue: [15] },
  /** §7.5: evening check-in window. */
  checkin: {
    schema: z.strictObject({
      enabled: z.boolean(),
      window_start: clockTime,
      latest: clockTime,
      buffer_minutes: z.int().min(0).max(180),
    }),
    defaultValue: DEFAULT_CHECKIN_SETTINGS,
  },
} as const;

export type SettingKey = keyof typeof SETTING_DEFINITIONS;
export type SettingValue<K extends SettingKey> = z.infer<(typeof SETTING_DEFINITIONS)[K]['schema']>;

export function settingId(userId: string, key: SettingKey): string {
  return stableId(userId, 'setting', key);
}

export function createSettingsRepository(ctx: RepoContext) {
  return {
    async get<K extends SettingKey>(key: K): Promise<SettingValue<K>> {
      const definition = SETTING_DEFINITIONS[key];
      const row = await ctx.store.get('settings', settingId(ctx.store.userId, key));
      if (row === null || row.deleted_at !== null) return definition.defaultValue as SettingValue<K>;
      const parsed = definition.schema.safeParse(row.value);
      return (parsed.success ? parsed.data : definition.defaultValue) as SettingValue<K>;
    },

    async set<K extends SettingKey>(key: K, value: SettingValue<K>): Promise<ChangeSet> {
      const parsed = SETTING_DEFINITIONS[key].schema.parse(value);
      const id = settingId(ctx.store.userId, key);
      const existing = await ctx.store.get('settings', id);
      const ts = ctx.now().toISOString();
      return commit(ctx, [
        write('settings', {
          id,
          user_id: ctx.store.userId,
          created_at: existing?.created_at ?? ts,
          updated_at: ts,
          server_updated_at: existing?.server_updated_at ?? null,
          deleted_at: null,
          key,
          value: parsed as never,
        }),
      ]);
    },
  };
}

export type SettingsRepository = ReturnType<typeof createSettingsRepository>;
