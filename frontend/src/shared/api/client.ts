export type ApiPath = `/api/${string}` | `/media/${string}`;

// Данные формы и строку JSON можно отправить повторно после обновления JWT.
export type ApiRequestInit = Omit<RequestInit, 'body'> & {
  body?: string | FormData | null;
};

export type ApiClient = {
  request: (path: ApiPath, init?: ApiRequestInit) => Promise<Response>;
  json: <T>(path: ApiPath, init?: ApiRequestInit) => Promise<T>;
};

export class ApiError extends Error {
  readonly status: number;
  readonly detail: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

const errorMessages: Partial<Record<number, string>> = {
  401: 'Сессия закончилась. Войдите снова.',
  403: 'У вас нет прав для этого действия.',
  404: 'Запись не найдена.',
  409: 'Действие конфликтует с текущими данными.',
  422: 'Сервер не принял данные. Проверьте поля формы.',
};

export async function sendApiRequest(
  path: ApiPath,
  init: ApiRequestInit = {},
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      mode: 'same-origin',
      credentials: 'same-origin',
      redirect: 'error',
    });
  } catch {
    init.signal?.throwIfAborted();
    throw new Error('Не удалось связаться с сервером. Попробуйте ещё раз.');
  }

  if (response.ok) {
    return response;
  }

  if (response.status >= 500) {
    throw new ApiError(response.status, 'Сервер временно недоступен. Попробуйте ещё раз.');
  }

  const body: unknown = await response.json().catch(() => null);
  init.signal?.throwIfAborted();
  const detail = body && typeof body === 'object' && 'detail' in body
    ? body.detail
    : undefined;
  const message = typeof detail === 'string' && detail.trim()
    ? detail
    : errorMessages[response.status] ?? 'Не удалось выполнить запрос. Попробуйте ещё раз.';

  throw new ApiError(response.status, message, detail);
}

export async function readApiJson<T>(
  response: Response,
  signal?: AbortSignal | null,
): Promise<T> {
  try {
    return await response.json() as T;
  } catch {
    signal?.throwIfAborted();
    throw new Error('Сервер вернул неожиданный ответ.');
  }
}