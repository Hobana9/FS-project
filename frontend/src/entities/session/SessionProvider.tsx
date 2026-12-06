import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AuthApiError, getCurrentUser, requestLogin, requestLogout, requestRefresh } from './api.ts';
import type { AuthSession, LoginInput } from './model.ts';

type StartupState =
  | { status: 'checking' }
  | { status: 'ready' }
  | { status: 'error'; message: string };

type SessionContextValue = {
  session: AuthSession | null;
  startup: StartupState;
  retrySession: () => void;
  signIn: (input: LoginInput) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [startup, setStartup] = useState<StartupState>({ status: 'checking' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function restore() {
      try {
        const { access_token: accessToken } = await requestRefresh();
        if (!active) return;

        const user = await getCurrentUser(accessToken);
        if (!active) return;

        setSession({ accessToken, user });
        setStartup({ status: 'ready' });
      } catch (error) {
        if (!active) return;

        if (error instanceof AuthApiError && error.status === 401) {
          setSession(null);
          setStartup({ status: 'ready' });
          return;
        }

        setStartup({
          status: 'error',
          message: error instanceof Error ? error.message : 'Не удалось проверить сессию.',
        });
      }
    }

    void restore();
    return () => {
      active = false;
    };
  }, [attempt]);

  function retrySession() {
    setStartup({ status: 'checking' });
    setAttempt((current) => current + 1);
  }

  async function signIn(input: LoginInput) {
    const { access_token: accessToken } = await requestLogin(input);
    const user = await getCurrentUser(accessToken);
    setSession({ accessToken, user });
  }

  async function signOut() {
    await requestLogout();
    setSession(null);
  }

  return (
    <SessionContext.Provider value={{ session, startup, retrySession, signIn, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (context === null) {
    throw new Error('useSession должен использоваться внутри SessionProvider');
  }
  return context;
}