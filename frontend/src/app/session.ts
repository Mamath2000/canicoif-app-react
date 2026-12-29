import { createContext, use } from 'react';
import type { Settings, User } from '../api/types';
import { capitalize } from '../lib/time';

export type SignedIn = { user: User; settings: Settings; trustedDeviceDays: number; signOut: () => void };
export const SessionContext = createContext<SignedIn | null>(null);

// Name given to the account, or its username
export const displayName = ({ name, username }: User) => name || capitalize(username);

// Account and settings, on every page behind the sign-in
export function useSession(): SignedIn {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession outside of a session');
  return session;
}
