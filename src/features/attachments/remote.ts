/** Supabase Storage access for attachment files (private bucket `attachments`, folder = user id). */
import { supabase } from '@/shared/supabase/client';

const BUCKET = 'attachments';
/** Signed links live one hour; they are only used right away (download or opening). */
const SIGNED_URL_SECONDS = 60 * 60;

export class NotUploadedError extends Error {}

function bucket() {
  if (supabase === null) throw new Error('Supabase is not configured');
  return supabase.storage.from(BUCKET);
}

export async function uploadBody(path: string, body: ArrayBuffer | Blob, contentType: string): Promise<void> {
  const { error } = await bucket().upload(path, body, { contentType, upsert: true });
  if (error !== null) throw new Error(`Upload failed: ${error.message}`);
}

/** Signed download link; NotUploadedError while the iPhone has not uploaded the file yet. */
export async function signedUrl(path: string): Promise<string> {
  const { data, error } = await bucket().createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error !== null) {
    if (/not.?found/i.test(error.message)) throw new NotUploadedError(path);
    throw new Error(`Signed URL failed: ${error.message}`);
  }
  return data.signedUrl;
}
