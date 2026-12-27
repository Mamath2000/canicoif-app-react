import { useCallback, useEffect, useRef } from 'react';
import { useBlocker, type Location } from 'react-router';
import Confirm from './Confirm';

type Props = {
  // Read when the user leaves, not at each render
  isDirty: () => boolean;
  // Navigation that keeps the form on screen
  stays?: (from: Location, to: Location) => boolean;
  onLeave?: () => void;
};

const samePage = (from: Location, to: Location) => from.pathname === to.pathname;

// Asks before a link, the back button or the closing of the tab loses what was typed
export default function LeaveGuard({ isDirty, stays = samePage, onLeave }: Props) {
  const blocker = useBlocker(useCallback(({ currentLocation, nextLocation }: { currentLocation: Location; nextLocation: Location }) => isDirty() && !stays(currentLocation, nextLocation), [isDirty, stays]));
  const left = useRef(false);
  useEffect(() => {
    const onUnload = (event: BeforeUnloadEvent) => { if (isDirty()) event.preventDefault(); };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [isDirty]);

  if (blocker.state !== 'blocked') return null;
  return (
    <DiscardConfirm
      onDiscard={() => { left.current = true; onLeave?.(); blocker.proceed(); }}
      // Also called once the navigation is accepted: it must not be cancelled then
      onClose={() => { if (!left.current) blocker.reset(); left.current = false; }}
    />
  );
}

export function DiscardConfirm({ onDiscard, onClose }: { onDiscard: () => void; onClose: () => void }) {
  return <Confirm title="Abandonner la saisie ?" text="Les changements ne sont pas enregistrés." confirm="Abandonner" failure="" run={async () => onDiscard()} onClose={onClose} />;
}
