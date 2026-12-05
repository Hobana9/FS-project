import type { LoginInput, RegisterInput, UserProfile } from './model.ts';

type TokenResponse = {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
};

async function requestJson<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      ...init,
      credentials: 'same-origin',
    });
  } catch {
    throw new Error('Не удалось связаться с сервером. Попробуйте ещё раз.');
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status >= 500) {
      throw new Error('Сервер временно недоступен. Попробуйте ещё раз.');
    }

    const detail =
      body && typeof body === 'object' && 'detail' in body ? body.detail : null;
    if (typeof detail === 'string' && detail) {
      throw new Error(detail);
    }

    const message = response.status === 422
      ? 'Сервер не принял данные. Проверьте поля формы.'
      : 'Не удалось выполнить запрос. Попробуйте ещё раз.';
    throw new Error(message);
  }

  if (body === null || typeof body !== 'object') {
    throw new Error('Сервер вернул неожиданный ответ.');
  }

  return body as T;
}

export function registerUser(input: RegisterInput): Promise<UserProfile> {
  return requestJson<UserProfile>('register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function requestLogin(input: LoginInput): Promise<TokenResponse> {
  return requestJson<TokenResponse>('login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function getCurrentUser(accessToken: string): Promise<UserProfile> {
  return requestJson<UserProfile>('me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}