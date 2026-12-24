const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

const READ_TRIES = 3;
const RETRY_DELAY_MS = 700;
const TIMEOUT_MS = 20_000;

export interface Session {
  accessToken: string;
  user: { id: string; email: string; fullName: string; role: string };
}

/** The request never got an answer. For a change, we cannot know whether it was saved. */
export class ConnectionError extends Error {
  constructor(isRead: boolean) {
    super(
      isRead
        ? 'No hay conexión con la app. Revisa tu internet e intenta de nuevo.'
        : 'Se cortó la conexión y no sabemos si el cambio quedó guardado. Revísalo antes de repetirlo.',
    );
    this.name = 'ConnectionError';
  }
}

let accessToken: string | null = null;
let refreshing: Promise<Session | null> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Only reads are repeated: repeating a change could save it twice. */
async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const isRead = !init.method || init.method === 'GET';
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(`${API_URL}${path}`, {
        ...init,
        credentials: 'include',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      if (!isRead || attempt === READ_TRIES) throw new ConnectionError(isRead);
      await wait(RETRY_DELAY_MS * attempt);
    }
  }
}

async function requestSession(): Promise<Session | null> {
  const res = await request('/auth/refresh', { method: 'POST' });
  if (res.status === 401) {
    accessToken = null;
    return null;
  }
  // Anything else (restarting server, too many requests) does not mean that the session ended
  if (!res.ok) throw new ConnectionError(true);
  const session = (await res.json()) as Session;
  accessToken = session.accessToken;
  return session;
}

/**
 * Renews the session; null when there is none. Each refresh token works once, so requests that expire together
 * must share one renewal: otherwise the second is rejected and signs the person out.
 */
export function refreshSession(): Promise<Session | null> {
  refreshing ??= requestSession().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

export async function fetchWithAuth(path: string, init: RequestInit = {}): Promise<Response> {
  const send = () =>
    request(path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers as Record<string, string>),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    });

  const sentToken = accessToken;
  const res = await send();
  if (res.status !== 401 || !sentToken) return res;

  // Another request may have renewed it while this one was on its way
  if (accessToken && accessToken !== sentToken) return send();
  if (await refreshSession()) return send();

  window.location.href = '/login';
  return res;
}

export async function errorMessage(res: Response): Promise<string> {
  const { message } = (await res.json().catch(() => ({}))) as { message?: string | string[] };
  if (res.status >= 500) return 'La app tuvo un problema. Intenta de nuevo en un momento.';
  if (res.status === 429) return 'Demasiados intentos seguidos. Espera un minuto e intenta de nuevo.';
  if (Array.isArray(message)) return message.join(' · ');
  return message ?? 'No se pudo completar la acción.';
}

export async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(path, init);
  if (!res.ok) throw new Error(await errorMessage(res));
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
