import { AlertDialog } from 'radix-ui';
import { createContext, type ReactNode, use, useCallback, useState } from 'react';
import { t } from '@/strings';
import { Button } from './button';

type Question = {
  title: string;
  body: ReactNode;
  action: string;
  danger?: boolean;
};
type Ask = (question: Question) => Promise<boolean>;
type Pending = Question & { answer: (yes: boolean) => void };

const ConfirmContext = createContext<Ask>(() => Promise.resolve(false));
export const useConfirm = () => use(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const ask = useCallback<Ask>(
    (question) => new Promise((resolve) => setPending({ ...question, answer: resolve })),
    [],
  );
  const answer = (yes: boolean) => {
    pending?.answer(yes);
    setPending(null);
  };

  return (
    <ConfirmContext value={ask}>
      {children}
      <AlertDialog.Root open={pending !== null} onOpenChange={(open) => !open && answer(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <AlertDialog.Content className="fixed inset-x-4 top-1/2 z-50 mx-auto max-w-md -translate-y-1/2 rounded-lg border bg-surface p-5 shadow-xl outline-none">
            <AlertDialog.Title className="text-lg leading-snug font-semibold">
              {pending?.title}
            </AlertDialog.Title>
            <AlertDialog.Description asChild>
              <div className="mt-2 text-muted">{pending?.body}</div>
            </AlertDialog.Description>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <Button>{t.common.cancel}</Button>
              </AlertDialog.Cancel>
              <Button variant={pending?.danger ? 'danger' : 'primary'} onClick={() => answer(true)}>
                {pending?.action}
              </Button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmContext>
  );
}
