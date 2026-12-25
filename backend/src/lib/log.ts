/**
 * Logs the innermost cause only. The database wrapper around it repeats the query with its
 * values, which can be a visitor's message or a private draft.
 */
export function logError(context: string, error: unknown): void {
  let cause = error;
  while (cause instanceof Error && cause.cause) cause = cause.cause;
  const reason = cause instanceof Error ? `${cause.name}: ${cause.message}` : 'Unknown error';
  console.error(`${context}: ${reason}`);
}
