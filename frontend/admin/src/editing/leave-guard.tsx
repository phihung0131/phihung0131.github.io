import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Dialog } from '@/ui/dialog';

/** Navigation state for leaving a record that no longer exists, where saving would be refused. */
export const WITHOUT_ASKING = { withoutAsking: true };

/** Asks before unsaved changes are left behind. */
export function LeaveGuard({
  isDirty,
  onSave,
  onDiscard,
}: {
  isDirty: () => boolean;
  onSave: () => Promise<boolean>;
  onDiscard: () => void;
}) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty() &&
      currentLocation.pathname !== nextLocation.pathname &&
      !nextLocation.state?.withoutAsking,
  );

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (isDirty()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  const stay = () => blocker.reset?.();
  return (
    <Dialog
      open={blocker.state === 'blocked'}
      onClose={stay}
      title={t.editing.leaveTitle}
      description={t.editing.leaveBody}
      footer={
        <>
          <Button variant="ghost" onClick={stay}>
            {t.editing.stay}
          </Button>
          <Button
            onClick={() => {
              onDiscard();
              blocker.proceed?.();
            }}
          >
            {t.editing.leaveDiscard}
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              if (await onSave()) blocker.proceed?.();
              else stay();
            }}
          >
            {t.editing.leaveSave}
          </Button>
        </>
      }
    />
  );
}
