import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, PasswordInput, Stack, TextInput } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { registerUser, useSession } from '../../entities/session/index.ts';

export type AuthMode = 'login' | 'register';

type Fields = {
  username: string;
  displayName: string;
  password: string;
  confirmPassword: string;
};

type FieldErrors = Partial<Record<keyof Fields, string>>;

type AuthFormProps = {
  mode: AuthMode;
  initialUsername: string;
};

function validate(values: Fields, mode: AuthMode): FieldErrors {
  const errors: FieldErrors = {};
  const username = values.username.trim();

  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/.test(username)) {
    errors.username = 'Введите от 3 до 32 символов: латинские буквы, цифры, точка, дефис или подчёркивание. Начните с буквы или цифры.';
  }

  const length = Array.from(values.password).length;
  if (length === 0) {
    errors.password = 'Введите пароль.';
  } else if (length > 128) {
    errors.password = 'Пароль должен содержать не более 128 символов.';
  } else if (mode === 'register' && length < 15) {
    errors.password = 'Пароль должен содержать не менее 15 символов.';
  }

  if (mode === 'register') {
    const nameLength = Array.from(values.displayName.trim()).length;
    if (nameLength === 0 || nameLength > 100) {
      errors.displayName = 'Введите имя длиной от 1 до 100 символов.';
    }

    if (!values.confirmPassword || values.confirmPassword !== values.password) {
      errors.confirmPassword = 'Повторите пароль. Пароли должны совпадать.';
    }
  }

  return errors;
}

export function AuthForm({ mode, initialUsername }: AuthFormProps) {
  const navigate = useNavigate();
  const { signIn } = useSession();
  const [values, setValues] = useState<Fields>({
    username: initialUsername,
    displayName: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const registering = mode === 'register';

  function updateField(field: keyof Fields, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const nextErrors = validate(values, mode);
    setErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length > 0) return;

    submitting.current = true;
    setPending(true);
    const input = {
      username: values.username.trim().toLowerCase(),
      password: values.password,
    };

    try {
      if (registering) {
        const user = await registerUser({
          ...input,
          display_name: values.displayName.trim(),
        });
        navigate('/login', {
          replace: true,
          state: { registeredUsername: user.username },
        });
      } else {
        await signIn(input);
      }
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Не удалось выполнить запрос.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack gap="md">
        {submitError && <Alert color="red" role="alert">{submitError}</Alert>}

        {registering && (
          <TextInput
            label="Имя"
            autoComplete="name"
            value={values.displayName}
            onChange={(event) => updateField('displayName', event.currentTarget.value)}
            error={errors.displayName}
            disabled={pending}
            required
          />
        )}

        <TextInput
          label="Логин"
          autoComplete="username"
          value={values.username}
          onChange={(event) => updateField('username', event.currentTarget.value)}
          error={errors.username}
          disabled={pending}
          required
        />

        <PasswordInput
          label="Пароль"
          description={registering ? 'От 15 до 128 символов' : undefined}
          autoComplete={registering ? 'new-password' : 'current-password'}
          value={values.password}
          onChange={(event) => updateField('password', event.currentTarget.value)}
          error={errors.password}
          disabled={pending}
          required
        />

        {registering && (
          <PasswordInput
            label="Повтори пароль"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={(event) => updateField('confirmPassword', event.currentTarget.value)}
            error={errors.confirmPassword}
            disabled={pending}
            required
          />
        )}

        <Button type="submit" loading={pending}>
          {registering ? 'Создать аккаунт' : 'Войти'}
        </Button>
      </Stack>
    </form>
  );
}