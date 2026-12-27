import { createContext, use } from 'react';
import type { Settings, User } from '../api/types';

export type SignedIn = { user: User; settings: Settings; trustedDeviceDays: number; signOut: () => void };
export const SessionContext = createContext<SignedIn | null>(null);

// Account and settings, on every page behind the sign-in
export function useSession(): SignedIn {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession outside of a session');
  return session;
}
