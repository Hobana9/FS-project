import type { LoginInput, RegisterInput, UserProfile } from './model.ts';

type TokenResponse = {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
};

export class AuthApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
  }
}

async function request(path: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      ...init,
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('Не удалось связаться с сервером. Попробуйте ещё раз.');
  }

  if (response.ok) {
    return response;
  }

  if (response.status >= 500) {
    throw new AuthApiError(response.status, 'Сервер временно недоступен. Попробуйте ещё раз.');
  }

  const body: unknown = await response.json().catch(() => null);
  const detail =
    body && typeof body === 'object' && 'detail' in body ? body.detail : null;
  if (typeof detail === 'string' && detail) {
    throw new AuthApiError(response.status, detail);
  }

  const message = response.status === 422
    ? 'Сервер не принял данные. Проверьте поля формы.'
    : 'Не удалось выполнить запрос. Попробуйте ещё раз.';
  throw new AuthApiError(response.status, message);
}

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  const response = await request(path, init);
  const body: unknown = await response.json().catch(() => null);
  if (body === null || typeof body !== 'object') {
    throw new Error('Сервер вернул неожиданный ответ.');
  }
  return body as T;
}

function withSessionCookie<T>(operation: () => Promise<T>): Promise<T> {
  const locks = navigator.locks;
  return locks
    ? locks.request('road-marking-session-cookie', operation)
    : operation();
}

// Strict Mode может дважды запустить эффект восстановления в одной вкладке.
let refreshInFlight: Promise<TokenResponse> | null = null;

export function registerUser(input: RegisterInput): Promise<UserProfile> {
  return requestJson<UserProfile>('register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function requestLogin(input: LoginInput): Promise<TokenResponse> {
  return withSessionCookie(() =>
    requestJson<TokenResponse>('login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
  );
}

export function requestRefresh(): Promise<TokenResponse> {
  if (refreshInFlight === null) {
    refreshInFlight = withSessionCookie(() =>
      requestJson<TokenResponse>('refresh', { method: 'POST' }),
    ).finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

export async function requestLogout(): Promise<void> {
  const response = await withSessionCookie(() => request('logout', { method: 'POST' }));
  if (response.status !== 204) {
    throw new Error('Сервер не подтвердил выход. Попробуйте ещё раз.');
  }
}

export function getCurrentUser(accessToken: string): Promise<UserProfile> {
  return requestJson<UserProfile>('me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}