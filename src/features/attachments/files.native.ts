/**
 * iPhone: offline-first attachment files (PROMPT.md §7.13). A new file is copied into the app's documents
 * folder, its row is saved at once and the upload runs as soon as there is network (pending list in
 * AsyncStorage). Files of appointments in the next 48 hours and pinned ones are downloaded and kept;
 * the rest is removed again. Opened files that are not kept land in the cache folder.
 * expo-file-system ~58 (File, Directory, Paths, File.downloadFileAsync, File.preview).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

import type { ChangeSet } from '@/data/rows';
import type { Repositories } from '@/data/repositories';
import { gatherItems } from '@/features/reminders/gatherItems';

import { MAX_FILE_BYTES, OFFLINE_WINDOW_HOURS, offlineWanted, type Attachment } from './logic';
import type { PickedFile } from './pick';
import { signedUrl, uploadBody } from './remote';
import type { AttachmentOwner } from './repository';

export const keepsOfflineCopies = true;

export class FileTooLargeError extends Error {}

const PENDING_KEY = 'attachments.pendingUploads';

function offlineRoot(): Directory {
  return new Directory(Paths.document, 'attachments');
}

function offlineFile(a: Pick<Attachment, 'id' | 'file_name'>): File {
  return new File(offlineRoot(), a.id, a.file_name);
}

function ensureDir(dir: Directory): void {
  dir.create({ intermediates: true, idempotent: true });
}

async function pendingIds(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(PENDING_KEY);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
}

async function setPending(ids: string[]): Promise<void> {
  await AsyncStorage.setItem(PENDING_KEY, JSON.stringify([...new Set(ids)]));
}

export async function addAttachment(
  repos: Repositories,
  owner: AttachmentOwner,
  file: PickedFile,
): Promise<ChangeSet> {
  const source = new File(file.uri);
  const size = file.size ?? source.size;
  if (size > MAX_FILE_BYTES) throw new FileTooLargeError(file.name);
  const row = repos.attachments.draft(owner, {
    fileName: file.name,
    mimeType: file.mimeType,
    sizeBytes: size,
  });
  const target = offlineFile(row);
  ensureDir(target.parentDirectory);
  source.copySync(target, { overwrite: true });
  await setPending([...(await pendingIds()), row.id]);
  const changes = await repos.attachments.save(row);
  void syncAttachmentFiles(repos).catch((error: unknown) =>
    console.warn('Attachment upload postponed', error),
  );
  return changes;
}

export function isOffline(attachment: Attachment): boolean {
  return offlineFile(attachment).exists;
}

/** Local file if kept, otherwise downloaded into the cache folder. */
export async function resolveAttachment(attachment: Attachment): Promise<string> {
  const kept = offlineFile(attachment);
  if (kept.exists) return kept.uri;
  const cached = new File(Paths.cache, 'attachments', attachment.id, attachment.file_name);
  if (cached.exists) return cached.uri;
  ensureDir(cached.parentDirectory);
  const url = await signedUrl(attachment.storage_path);
  return (await File.downloadFileAsync(url, cached, { idempotent: true })).uri;
}

export function localBytes(): number {
  const root = offlineRoot();
  return root.exists ? (root.size ?? 0) : 0;
}

let running: Promise<void> | null = null;

async function runSync(repos: Repositories): Promise<void> {
  const all = await repos.attachments.listAll();
  const byId = new Map(all.map((a) => [a.id, a]));

  // 1. Uploads that were added offline.
  const pending = await pendingIds();
  const stillPending: string[] = [];
  for (const id of pending) {
    const row = byId.get(id);
    const local = row === undefined ? null : offlineFile(row);
    if (row === undefined || local === null || !local.exists) continue;
    try {
      await uploadBody(row.storage_path, await local.arrayBuffer(), row.mime_type);
    } catch (error) {
      console.warn('Attachment upload failed', error);
      stillPending.push(id);
    }
  }
  await setPending(stillPending);

  // 2. Keep what is needed in the next 48 hours or pinned.
  const now = new Date();
  const items = await gatherItems(repos, {
    start: now,
    end: new Date(now.getTime() + OFFLINE_WINDOW_HOURS * 3_600_000),
  });
  const wanted = offlineWanted(all, items, now);
  for (const id of wanted) {
    const row = byId.get(id);
    if (row === undefined || offlineFile(row).exists) continue;
    try {
      const target = offlineFile(row);
      ensureDir(target.parentDirectory);
      await File.downloadFileAsync(await signedUrl(row.storage_path), target, { idempotent: true });
    } catch (error) {
      console.warn('Attachment download failed', error);
    }
  }

  // 3. Remove local copies that are no longer needed (never one that still waits for its upload).
  const root = offlineRoot();
  if (!root.exists) return;
  const keep = new Set([...wanted, ...stillPending]);
  for (const entry of root.list()) {
    if (entry instanceof Directory && !keep.has(entry.name)) entry.delete();
  }
}

/** Uploads pending files and updates the offline copies; concurrent calls share one run. */
export function syncAttachmentFiles(repos: Repositories): Promise<void> {
  running ??= runSync(repos).finally(() => {
    running = null;
  });
  return running;
}

/** Other file types: iOS Quick Look. */
export async function openExternally(attachment: Attachment): Promise<void> {
  await new File(await resolveAttachment(attachment)).preview({ title: attachment.file_name });
}
