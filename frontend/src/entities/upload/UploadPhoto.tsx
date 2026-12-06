import { useEffect, useState } from 'react';
import { Center, Image, Loader, Text } from '@mantine/core';
import type { ApiClient } from '../../shared/api/index.ts';

type UploadPhotoProps = {
  api: ApiClient | undefined;
  photoUrl: string;
  alt: string;
};

type PhotoResult = {
  path: string;
  source: string | null;
};

function isPhotoPath(path: string): path is `/media/${string}` {
  return /^\/media\/[a-z0-9-]{1,120}\.(?:jpg|png)$/.test(path);
}

export function UploadPhoto({ api, photoUrl, alt }: UploadPhotoProps) {
  const [photo, setPhoto] = useState<PhotoResult | null>(null);

  useEffect(() => {
    if (!api) return;

    const controller = new AbortController();
    let objectUrl: string | undefined;

    async function load(client: ApiClient) {
      try {
        if (!isPhotoPath(photoUrl)) {
          throw new Error('Некорректный адрес фотографии.');
        }

        const response = await client.request(photoUrl, { signal: controller.signal });
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        if (blob.type !== 'image/jpeg' && blob.type !== 'image/png') {
          throw new Error('Сервер вернул неподдерживаемый формат изображения.');
        }

        objectUrl = URL.createObjectURL(blob);
        setPhoto({ path: photoUrl, source: objectUrl });
      } catch {
        if (!controller.signal.aborted) {
          setPhoto({ path: photoUrl, source: null });
        }
      }
    }

    void load(api);
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [api, photoUrl]);

  const current = photo?.path === photoUrl ? photo : null;

  if (current?.source) {
    return (
      <Image
        src={current.source}
        alt={alt}
        w={96}
        h={60}
        fit="cover"
        radius="sm"
        onError={() => setPhoto({ path: photoUrl, source: null })}
      />
    );
  }

  return (
    <Center w={96} h={60}>
      {current ? <Text size="xs" c="dimmed">Нет фото</Text> : <Loader size="xs" />}
    </Center>
  );
}