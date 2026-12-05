import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { getCurrentUser, requestLogin } from './api.ts';
import type { AuthSession, LoginInput } from './model.ts';

type SessionContextValue = {
  session: AuthSession | null;
  signIn: (input: LoginInput) => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);

  async function signIn(input: LoginInput) {
    const { access_token: accessToken } = await requestLogin(input);
    const user = await getCurrentUser(accessToken);
    setSession({ accessToken, user });
  }

  return (
    <SessionContext.Provider value={{ session, signIn }}>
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