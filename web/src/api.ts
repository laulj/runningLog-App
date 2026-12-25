/** Every request to the server, and the shape of what comes back. */

export type User = { username: string; email: string };
export type Strategy = { id: number; name: string; description: string };
/** Whole metres and whole seconds. The date is the runner's own calendar day, such as 2026-12-23. */
export type Run = {
  id: number;
  date: string;
  strategy: number | null;
  distance_m: number;
  duration_s: number;
  pace_s: number;
  laps: number[];
  note: string;
};
export type RunInput = Omit<Run, 'id' | 'pace_s'>;
export type Summary = {
  runs: number;
  distance_m: number;
  duration_s: number;
  pace_s: number | null;
  longest: Run | null;
  fastest_5k: Run | null;
};
export type Registration = { username: string; email: string; password1: string; password2: string };

export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string[]>;

  constructor(message: string, status: number, fields: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** What the server says is wrong with each field, in one sentence. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  return Object.fromEntries(Object.entries(error.fields).map(([name, says]) => [name, says.join(' ')]));
}

/** Django refuses a change without this token, which it keeps in a cookie. */
const csrfToken = () => document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] ?? '';

async function request<T>(method: string, path: string, body?: object): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (method !== 'GET') headers['X-CSRFToken'] = csrfToken();
  if (body) headers['content-type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`/api/${path}`, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new ApiError("The server can't be reached. Check your connection and try again.", 0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(data?.error ?? 'Something went wrong on the server. Try again.', response.status, data?.fields);
  }
  return data as T;
}

export const api = {
  session: () => request<{ user: User | null }>('GET', 'session').then((data) => data.user),
  signIn: (body: { username: string; password: string }) =>
    request<{ user: User }>('POST', 'login', body).then((data) => data.user),
  signOut: () => request<void>('POST', 'logout'),
  register: (body: Registration) => request<{ user: User }>('POST', 'register', body).then((data) => data.user),

  strategies: () => request<{ strategies: Strategy[] }>('GET', 'strategies').then((data) => data.strategies),
  saveStrategy: ({ id, ...body }: { id?: number; name: string; description: string }) =>
    request<Strategy>(id ? 'PUT' : 'POST', id ? `strategies/${id}` : 'strategies', body),
  deleteStrategy: (id: number) => request<void>('DELETE', `strategies/${id}`),

  runs: (strategy: string) =>
    request<{ runs: Run[] }>('GET', `runs?${new URLSearchParams({ strategy })}`).then((data) => data.runs),
  saveRun: ({ id, ...body }: RunInput & { id?: number }) =>
    request<Run>(id ? 'PUT' : 'POST', id ? `runs/${id}` : 'runs', body),
  deleteRun: (id: number) => request<void>('DELETE', `runs/${id}`),
  summary: (strategy: string, month: string) =>
    request<Summary>('GET', `summary?${new URLSearchParams({ strategy, month })}`),
};
