import type { IconName } from '../ui/Icon';
import type { SignedIn } from './session';

type Entry = { to: string; label: string; short: string; icon: IconName };

export function navigation({ settings }: SignedIn): Entry[] {
  const entries: Entry[] = [
    { to: '/agenda', label: 'Agenda', short: 'Agenda', icon: 'calendar' },
    { to: '/clients', label: 'Clients', short: 'Clients', icon: 'people' },
    { to: '/animaux', label: 'Animaux', short: 'Animaux', icon: 'paw' },
  ];
  if (settings.smsEnabled) entries.push({ to: '/rappels', label: 'Rappels SMS', short: 'Rappels', icon: 'message' });
  if (settings.statsAccess) entries.push({ to: '/statistiques', label: 'Statistiques', short: 'Stats', icon: 'stats' });
  return entries;
}
