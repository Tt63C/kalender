import type { z } from 'zod';

import type { TableName, tableSchemas } from '@/shared/models/tables';

/** A row as validated by the zod model (server shape). */
export type ServerRow<T extends TableName> = z.infer<(typeof tableSchemas)[T]>;

/**
 * A row as the app handles it. server_updated_at is null on the iPhone until the row was pushed
 * once; the web always has it.
 */
export type Row<T extends TableName> = Omit<ServerRow<T>, 'server_updated_at'> & {
  server_updated_at: string | null;
};
