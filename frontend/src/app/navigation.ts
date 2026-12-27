import type { IconName } from '../ui/Icon';
import type { SignedIn } from './session';

type Entry = { to: string; label: string; short: string; icon: IconName; phoneIcon?: IconName };

export function navigation({ settings }: SignedIn): Entry[] {
  const entries: Entry[] = [
    { to: '/agenda', label: 'Agenda', short: 'Agenda', icon: 'calendar' },
    { to: '/clients', label: 'Clients et animaux', short: 'Recherche', icon: 'people', phoneIcon: 'search' },
    { to: '/rappels', label: 'Rappels SMS', short: 'Rappels', icon: 'message' },
  ];
  if (settings.showStatsFlag) entries.push({ to: '/statistiques', label: 'Statistiques', short: 'Stats', icon: 'stats' });
  return entries;
}
