import { useCallback, useEffect, useState } from 'react';
import type { ApiClient, ApiPath } from './client.ts';

const PAGE_SIZE = 20;

type Result<T> = {
  api: ApiClient;
  path: ApiPath;
  attempt: number;
} & (
  | { status: 'ready'; data: T[]; hasNext: boolean }
  | { status: 'error'; errorMessage: string }
);

export function useApiList<T>(
  api: ApiClient | undefined,
  endpoint: `/api/${string}`,
  page: number,
  filters = '',
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  const params = new URLSearchParams(filters);
  params.set('skip', String(page * PAGE_SIZE));
  params.set('limit', String(PAGE_SIZE + 1));
  const path: ApiPath = `${endpoint}?${params.toString()}`;

  useEffect(() => {
    if (!api) return;

    const controller = new AbortController();

    async function load(client: ApiClient) {
      try {
        const items = await client.json<T[]>(path, { signal: controller.signal });
        if (!Array.isArray(items)) {
          throw new Error('Сервер вернул неожиданный формат списка.');
        }
        if (controller.signal.aborted) return;

        setResult({
          api: client,
          path,
          attempt,
          status: 'ready',
          data: items.slice(0, PAGE_SIZE),
          hasNext: items.length > PAGE_SIZE,
        });
      } catch (error) {
        if (controller.signal.aborted) return;

        setResult({
          api: client,
          path,
          attempt,
          status: 'error',
          errorMessage: error instanceof Error ? error.message : 'Не удалось загрузить список.',
        });
      }
    }

    void load(api);
    return () => controller.abort();
  }, [api, path, attempt]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  const current = result && result.api === api && result.path === path && result.attempt === attempt
    ? result
    : null;

  return {
    status: current?.status ?? 'loading',
    data: current?.status === 'ready' ? current.data : [],
    hasNext: current?.status === 'ready' && current.hasNext,
    errorMessage: current?.status === 'error' ? current.errorMessage : undefined,
    retry,
  } as const;
}