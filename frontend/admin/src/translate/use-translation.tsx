import type { Locale } from '@portfolio/contract';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { RecordEditor } from '@/editing/use-record-editor';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { Dialog } from '@/ui/dialog';
import { planTranslation, type Task, translateFields } from './plan';
import { createTranslator } from './translator';

type Goal = 'publish' | 'preview';
type Progress = { done: number; total: number };

/** Fills in the other language on request, in every editor. */
export function useTranslation<D extends object>(
  editor: RecordEditor<D>,
  labels: Record<string, string>,
) {
  const { recoveryKey: scope, data, record, writing } = editor;
  const tasks = useMemo(
    () => planTranslation(scope, data, record, writing),
    [scope, data, record, writing],
  );
  const [asking, setAsking] = useState<Goal | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const abort = useRef<AbortController | null>(null);

  const translate = async (chosen: Task[]): Promise<(now: D) => D> => {
    const controller = new AbortController();
    abort.current = controller;
    setProgress({ done: 0, total: 0 });
    const translator = (from: Locale, to: Locale) =>
      createTranslator(from, to, {
        send: api.translate,
        signal: controller.signal,
        onProgress: ({ done = 0, total = 0 }) =>
          setProgress((now) => now && { done: now.done + done, total: now.total + total }),
      });
    try {
      return await translateFields(scope, data, chosen, {
        en: translator('vi', 'en'),
        vi: translator('en', 'vi'),
      });
    } catch (error) {
      // One failure ends the whole translation, so what is still running is of no use.
      controller.abort();
      throw error;
    } finally {
      setProgress(null);
    }
  };

  const run = (goal: Goal, chosen: Task[]) => {
    setAsking(null);
    if (goal === 'publish')
      return editor.publish({ confirmed: true, prepare: () => translate(chosen) });
    const [first] = chosen;
    if (!first) return;
    return editor.fill(async () => {
      const change = await translate(chosen);
      editor.setLocale(first.to);
      toast.success(t.translate.previewReady);
      return change;
    });
  };
  const start = (goal: Goal) => {
    // A required field that is empty in both languages would stop the publishing afterwards.
    const isStuck = editor.missing.some(({ field }) => !tasks.some((task) => task.field === field));
    if (goal === 'publish' && isStuck) return void editor.publish();
    if (tasks.some((task) => task.replaces)) setAsking(goal);
    else void run(goal, tasks);
  };

  const edited = tasks.filter((task) => task.replaces);
  const dialogs = (
    <>
      <Dialog
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={t.translate.askTitle}
        description={t.translate.askBody}
        footer={
          asking && (
            <>
              <Button
                onClick={() =>
                  run(
                    asking,
                    tasks.filter((task) => !task.replaces),
                  )
                }
              >
                {asking === 'publish' ? t.translate.keepAndPublish : t.translate.keep}
              </Button>
              <Button variant="primary" onClick={() => run(asking, tasks)}>
                {t.translate.replace}
              </Button>
            </>
          )
        }
      >
        <ul className="mt-3 list-disc pl-5">
          {edited.map(({ field, to }) => (
            <li key={field}>{t.editing.missingItem(labels[field] ?? field, to)}</li>
          ))}
        </ul>
      </Dialog>
      <Dialog
        open={progress !== null}
        onClose={() => abort.current?.abort()}
        title={t.translate.running}
        description={t.translate.runningBody}
        footer={<Button onClick={() => abort.current?.abort()}>{t.common.cancel}</Button>}
      >
        <progress
          aria-label={t.translate.running}
          value={progress?.done}
          max={progress?.total || 1}
          className={cn(
            'mt-4 h-1.5 w-full appearance-none overflow-hidden rounded-sm bg-ink/10 [&::-moz-progress-bar]:bg-accent [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-accent',
            // The first answer takes a while, so show that something is going on.
            !progress?.done && 'animate-pulse bg-accent/50',
          )}
        />
      </Dialog>
    </>
  );
  return { needed: tasks.length > 0, start, dialogs };
}
