/**
 * A refused API call as the page sees it: the code the server sent (never
 * its text, so the page can say why in the user's language) and the numbers
 * the message needs. A reply that can't be read is code 'server'.
 */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    readonly params: Record<string, number> = {}
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

const numbersOf = (v: unknown): Record<string, number> =>
  v && typeof v === 'object'
    ? Object.fromEntries(Object.entries(v).filter((e): e is [string, number] => typeof e[1] === 'number'))
    : {};

/** The JSON of a reply; throws ApiError with the server's code when the request failed or the reply isn't JSON */
export async function readJson<T>(res: Response): Promise<T> {
  const data: unknown = await res.json().catch(() => null);
  if (res.ok && data !== null && typeof data === 'object') {return data as T;}
  const body = data && typeof data === 'object' ? (data as { code?: unknown; params?: unknown }) : {};
  throw new ApiError(typeof body.code === 'string' ? body.code : 'server', res.status, numbersOf(body.params));
}

/**
 * The message key for an error: the feature's key for the server's code,
 * 'apiErrServer' for a code it doesn't know, 'apiErrNetwork' when no reply came
 */
export function errorKey(err: unknown, keys: Readonly<Record<string, string>>): string {
  if (!(err instanceof ApiError)) {return 'apiErrNetwork';}
  return Object.hasOwn(keys, err.code) ? keys[err.code]! : 'apiErrServer';
}
