import { ApiError, readApiJson, sendApiRequest } from '../../shared/api/index.ts';
import type { ApiClient, ApiPath, ApiRequestInit } from '../../shared/api/index.ts';
import { requestRefresh } from './api.ts';

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function createAuthorizedApi(initialToken: string, onExpired: () => void) {
  let accessToken: string | null = initialToken;
  let renewal: Promise<string> | null = null;

  function close() {
    accessToken = null;
  }

  function currentToken(): string {
    if (accessToken === null) {
      throw new ApiError(401, 'Сессия закончилась. Войдите снова.');
    }
    return accessToken;
  }

  function expire() {
    close();
    onExpired();
  }

  async function refreshToken(rejectedToken: string): Promise<string> {
    const token = currentToken();
    if (token !== rejectedToken) {
      return token;
    }

    if (renewal === null) {
      renewal = requestRefresh()
        .then(({ access_token: nextToken }) => {
          currentToken();
          accessToken = nextToken;
          return nextToken;
        })
        .catch((error: unknown) => {
          if (isUnauthorized(error) && accessToken === rejectedToken) {
            expire();
          }
          throw error;
        })
        .finally(() => {
          renewal = null;
        });
    }

    return renewal;
  }

  function send(path: ApiPath, init: ApiRequestInit, token: string) {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return sendApiRequest(path, { ...init, headers });
  }

  async function request(path: ApiPath, init: ApiRequestInit = {}): Promise<Response> {
    init.signal?.throwIfAborted();
    const token = currentToken();

    try {
      const response = await send(path, init, token);
      currentToken();
      return response;
    } catch (error) {
      if (!isUnauthorized(error)) {
        throw error;
      }
    }

    init.signal?.throwIfAborted();
    const nextToken = await refreshToken(token);
    init.signal?.throwIfAborted();

    try {
      const response = await send(path, init, nextToken);
      currentToken();
      return response;
    } catch (error) {
      if (isUnauthorized(error) && accessToken === nextToken) {
        expire();
      }
      throw error;
    }
  }

  const api: ApiClient = {
    request,
    async json<T>(path: ApiPath, init?: ApiRequestInit): Promise<T> {
      const response = await request(path, init);
      return readApiJson<T>(response, init?.signal);
    },
  };

  return { api, close };
}