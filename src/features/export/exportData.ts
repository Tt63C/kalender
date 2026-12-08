/**
 * Export (PROMPT.md §7.16, §10 "Export in der App"): JSON of every table plus a file list
 * (attachments: name, type, size, storage path). Deleted rows are included and marked by
 * deleted_at, so the export is a full copy of what this device knows.
 */
import type { DataStore } from '@/data/DataStore';
import type { Row } from '@/data/types';
import { TABLE_NAMES, type TableName } from '@/shared/models/tables';
import { today } from '@/shared/utils/wallTime';

export const EXPORT_FORMAT = 'kalender-export';
export const EXPORT_VERSION = 1;

export type ExportFile = {
  format: typeof EXPORT_FORMAT;
  version: typeof EXPORT_VERSION;
  exported_at: string;
  user_id: string;
  /** Rows per table, sorted by id. */
  tables: Record<TableName, Row<TableName>[]>;
  files: {
    file_name: string;
    mime_type: string;
    size_bytes: number;
    storage_path: string;
    owner_type: string;
  }[];
};

export function buildExport(
  tables: Record<TableName, Row<TableName>[]>,
  userId: string,
  now: Date,
): ExportFile {
  const sorted = Object.fromEntries(
    TABLE_NAMES.map((t) => [t, [...(tables[t] ?? [])].sort((a, b) => a.id.localeCompare(b.id))]),
  ) as Record<TableName, Row<TableName>[]>;
  const attachments = sorted.attachments as Row<'attachments'>[];
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exported_at: now.toISOString(),
    user_id: userId,
    tables: sorted,
    files: attachments
      .filter((a) => a.deleted_at === null)
      .map((a) => ({
        file_name: a.file_name,
        mime_type: a.mime_type,
        size_bytes: a.size_bytes,
        storage_path: a.storage_path,
        owner_type: a.owner_type,
      })),
  };
}

export async function collectExport(store: DataStore, now: Date): Promise<ExportFile> {
  const entries = await Promise.all(
    TABLE_NAMES.map(async (t) => [t, await store.list(t, { deleted: 'include' })] as const),
  );
  return buildExport(Object.fromEntries(entries) as Record<TableName, Row<TableName>[]>, store.userId, now);
}

/** e.g. kalender-export-2026-12-08.json (Berlin date). */
export function exportFileName(now: Date): string {
  return `kalender-export-${today(now)}.json`;
}

export function rowCount(file: ExportFile): number {
  return Object.values(file.tables).reduce((sum, rows) => sum + rows.length, 0);
}
