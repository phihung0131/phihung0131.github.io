import type { MessageRecord } from '@portfolio/contract';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Mail, MailOpen, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { toastError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { keys, useMessages } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';
import { Screen } from '@/ui/layout';
import { Empty, Loaded } from '@/ui/state';

export function InboxScreen() {
  const query = useMessages();
  const [params, setParams] = useSearchParams();
  const openId = params.get('id');
  return (
    <Screen title={t.inbox.title}>
      <Loaded query={query}>
        {(messages) => {
          if (messages.length === 0)
            return <Empty title={t.inbox.empty} body={t.inbox.emptyBody} />;
          const open = messages.find((message) => message.id === openId);
          return (
            <div className="md:grid md:grid-cols-[18rem_minmax(0,1fr)] md:gap-8">
              <ul className={cn('divide-y border-y md:block md:self-start', open && 'hidden')}>
                {messages.map((message) => (
                  <li key={message.id}>
                    <button
                      type="button"
                      aria-current={message.id === openId}
                      onClick={() => setParams({ id: message.id })}
                      className="block w-full border-l-2 border-transparent px-3 py-2.5 text-left hover:bg-ink/6 aria-[current=true]:border-accent aria-[current=true]:bg-glass"
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn('truncate', !message.read && 'font-semibold')}>
                          {message.name}
                        </span>
                        {!message.read && (
                          <span className="shrink-0 text-xs font-medium">{t.inbox.unread}</span>
                        )}
                      </span>
                      <span className="block truncate text-[0.8125rem] text-muted">
                        {message.body}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {open ? (
                <Message key={open.id} message={open} onClose={() => setParams({})} />
              ) : (
                <p className="hidden text-muted md:block">{t.inbox.pick}</p>
              )}
            </div>
          );
        }}
      </Loaded>
    </Screen>
  );
}

function Message({ message, onClose }: { message: MessageRecord; onClose: () => void }) {
  const client = useQueryClient();
  const confirm = useConfirm();
  const setRead = useMutation({
    mutationFn: (read: boolean) => api.messages.setRead(message.id, read),
    onError: toastError,
    onSuccess: (next) =>
      client.setQueryData<MessageRecord[]>(keys.messages, (all) =>
        all?.map((item) => (item.id === next.id ? next : item)),
      ),
  });
  const remove = useMutation({
    mutationFn: () => api.messages.remove(message.id),
    onError: toastError,
    onSuccess: () => {
      onClose();
      client.setQueryData<MessageRecord[]>(keys.messages, (all) =>
        all?.filter((item) => item.id !== message.id),
      );
      toast.success(t.list.deleted);
    },
  });

  // Opening a message marks it as read, once.
  const opened = useRef(false);
  const { mutate } = setRead;
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (!message.read) mutate(true);
  }, [message.read, mutate]);

  const askRemove = async () => {
    const yes = await confirm({
      title: t.inbox.deleteTitle(message.name),
      body: t.inbox.deleteBody,
      action: t.common.delete,
      danger: true,
    });
    if (yes) remove.mutate();
  };

  return (
    <article className="min-w-0">
      <Button size="sm" variant="ghost" className="mb-3 -ml-2.5 md:hidden" onClick={onClose}>
        <ArrowLeft />
        {t.common.back}
      </Button>
      <h2 className="text-base font-semibold break-words">{message.name}</h2>
      <p className="break-all text-muted">{message.email}</p>
      <p className="text-[0.8125rem] text-muted">
        {formatDateTime(message.createdAt)}. {t.inbox.sentIn(message.locale)}
      </p>
      <p className="my-6 max-w-prose text-base leading-relaxed break-words whitespace-pre-wrap">
        {message.body}
      </p>
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button variant="primary" asChild>
          <a href={`mailto:${encodeURIComponent(message.email)}`}>
            <Mail />
            {t.inbox.reply}
          </a>
        </Button>
        <Button
          disabled={setRead.isPending || !message.read}
          onClick={() => setRead.mutate(false, { onSuccess: onClose })}
        >
          <MailOpen />
          {t.inbox.markUnread}
        </Button>
        <Button
          variant="ghost"
          className="text-danger"
          disabled={remove.isPending}
          onClick={askRemove}
        >
          <Trash2 />
          {t.common.delete}
        </Button>
      </div>
    </article>
  );
}
