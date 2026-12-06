import { readApiJson, sendApiRequest } from '../../shared/api/index.ts';
import type { ApiClient, ApiRequestInit } from '../../shared/api/index.ts';
import type { LoginInput, RegisterInput, UserProfile } from './model.ts';

type TokenResponse = {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
};

async function requestJson<T>(
  action: 'register' | 'login' | 'refresh',
  init: ApiRequestInit,
): Promise<T> {
  const response = await sendApiRequest(`/api/auth/${action}`, init);
  return readApiJson<T>(response, init.signal);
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
  const response = await withSessionCookie(() =>
    sendApiRequest('/api/auth/logout', { method: 'POST' }),
  );
  if (response.status !== 204) {
    throw new Error('Сервер не подтвердил выход. Попробуйте ещё раз.');
  }
}

export function getCurrentUser(api: ApiClient): Promise<UserProfile> {
  return api.json<UserProfile>('/api/auth/me');
}