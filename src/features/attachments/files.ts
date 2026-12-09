/**
 * Web (PWA): files go straight to Supabase Storage; nothing is kept offline. Opening uses a signed link.
 * iOS: files.native.ts.
 */
import type { ChangeSet } from '@/data/rows';
import type { Repositories } from '@/data/repositories';

import { MAX_FILE_BYTES, type Attachment } from './logic';
import type { PickedFile } from './pick';
import { signedUrl, uploadBody } from './remote';
import type { AttachmentOwner } from './repository';

export const keepsOfflineCopies = false;

export class FileTooLargeError extends Error {}

export async function addAttachment(
  repos: Repositories,
  owner: AttachmentOwner,
  file: PickedFile,
): Promise<ChangeSet> {
  const blob = await (await fetch(file.uri)).blob();
  if (blob.size > MAX_FILE_BYTES) throw new FileTooLargeError(file.name);
  const row = repos.attachments.draft(owner, {
    fileName: file.name,
    mimeType: file.mimeType,
    sizeBytes: blob.size,
  });
  await uploadBody(row.storage_path, blob, row.mime_type);
  return repos.attachments.save(row);
}

/** A URI the viewer can display. */
export function resolveAttachment(attachment: Attachment): Promise<string> {
  return signedUrl(attachment.storage_path);
}

export function isOffline(_attachment: Attachment): boolean {
  return false;
}

/** Bytes kept on this device. */
export function localBytes(): number {
  return 0;
}

export function syncAttachmentFiles(_repos: Repositories): Promise<void> {
  return Promise.resolve();
}

/** Opens a non-image, non-PDF file with the system (web: new tab). */
export async function openExternally(attachment: Attachment): Promise<void> {
  window.open(await resolveAttachment(attachment), '_blank', 'noopener');
}
