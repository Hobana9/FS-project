import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ApiError } from '../../shared/api/index.ts';
import { getCurrentUser, requestLogin, requestLogout, requestRefresh } from './api.ts';
import { createAuthorizedApi } from './authorized-api.ts';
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
  const activeClient = useRef<ReturnType<typeof createAuthorizedApi> | null>(null);

  const openSession = useCallback(async (accessToken: string, isActive: () => boolean = () => true) => {
    const client = createAuthorizedApi(accessToken, () => {
      if (activeClient.current === client) {
        activeClient.current = null;
        setSession(null);
      }
    });

    try {
      const user = await getCurrentUser(client.api);
      if (!isActive()) {
        client.close();
        return;
      }

      activeClient.current?.close();
      activeClient.current = client;
      setSession({ api: client.api, user });
    } catch (error) {
      client.close();
      throw error;
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function restore() {
      try {
        const { access_token: accessToken } = await requestRefresh();
        if (!active) return;

        await openSession(accessToken, () => active);
        if (active) setStartup({ status: 'ready' });
      } catch (error) {
        if (!active) return;

        if (error instanceof ApiError && error.status === 401) {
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
  }, [attempt, openSession]);

  function retrySession() {
    setStartup({ status: 'checking' });
    setAttempt((current) => current + 1);
  }

  async function signIn(input: LoginInput) {
    const { access_token: accessToken } = await requestLogin(input);
    await openSession(accessToken);
  }

  async function signOut() {
    const client = activeClient.current;
    await requestLogout();

    if (activeClient.current === client) {
      client?.close();
      activeClient.current = null;
      setSession(null);
    }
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