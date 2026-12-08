/** Error of a Supabase call; `detail` holds the PostgREST error object. */
export class SupabaseError extends Error {
  constructor(
    readonly operation: string,
    readonly detail: unknown,
  ) {
    super(
      `Supabase ${operation} failed: ${detail instanceof Error ? detail.message : JSON.stringify(detail)}`,
    );
  }
}
