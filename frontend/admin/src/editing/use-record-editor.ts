import {
  findMissingTranslations,
  type Locale,
  type Published,
  type PublishStatus,
} from '@portfolio/contract';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { z } from 'zod';
import { ApiFailure } from '@/lib/api';
import { reportDeploy } from '@/lib/deploy';
import { isEqual } from '@/lib/equal';
import { toastError } from '@/lib/errors';
import { clearRecovery, readRecovery, writeRecovery } from '@/lib/recovery';
import { t } from '@/strings';
import { isCorrection } from '@/translate/plan';
import { fieldId, focusField } from './focus';
import { type FieldErrors, validate } from './validate';
import { readWritingLocale, saveWritingLocale } from './writing-locale';

export type EditableRecord<D> = {
  id: string;
  status: PublishStatus;
  staleLocale: Locale | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  data: D;
};

/** Slow work, such as a translation, that ends in a change of the data. */
type Prepare<D> = () => Promise<(now: D) => D>;

type Source<D extends object, R extends EditableRecord<D>> = {
  /** Kind of record as used by the publishing rules in the contract. */
  kind: string;
  /** Names the local recovery copy. */
  recoveryKey: string;
  schema: z.ZodType;
  empty: D;
  /** Null for a record that has not been created yet. */
  record: R | null;
  create?: (data: D) => Promise<R>;
  save: (
    id: string,
    body: { version: number; data: D; translationConfirmed: boolean },
  ) => Promise<R>;
  publish: (id: string, version: number) => Promise<Published<R>>;
  unpublish: (id: string, version: number) => Promise<Published<R>>;
  reload: () => Promise<R | null>;
  /** Called with every new state of the record that the server returns. */
  onRecord: (record: R) => void;
  onCreated?: (record: R) => void;
  /** Lets a screen with tabs open the right one before the field gets focus. */
  onFocusField?: (field: string) => void;
};

/**
 * State of one record while it is edited: working text, saving, publishing, and the cases
 * in which the server refuses. Nothing typed here is dropped without the author's decision.
 */
export function useRecordEditor<D extends object, R extends EditableRecord<D>>(
  source: Source<D, R>,
) {
  const { kind, recoveryKey, schema, empty } = source;
  const [recovered, setRecovered] = useState(() => {
    const copy = readRecovery<D>(recoveryKey, empty);
    return copy && !isEqual(copy.data, source.record?.data ?? empty) ? copy : null;
  });
  const [record, setRecord] = useState(source.record);
  // A recovered copy keeps the version it was based on, so an outdated copy causes a conflict
  // on save instead of overwriting newer content.
  const [version, setVersion] = useState(recovered?.version ?? source.record?.version ?? 0);
  const [data, setData] = useState<D>(recovered?.data ?? source.record?.data ?? empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [askStale, setAskStale] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [writing, setWritingState] = useState(readWritingLocale);
  const [locale, setLocale] = useState(writing);

  const dirty = useMemo(() => !isEqual(data, record?.data ?? empty), [data, record, empty]);
  const missing = useMemo(() => findMissingTranslations(kind, data), [kind, data]);

  // Read by event handlers that run before the next render, such as leaving right after a save.
  const latest = useRef({ data, version, dirty, busy });
  useLayoutEffect(() => {
    latest.current = { data, version, dirty, busy: latest.current.busy };
  }, [data, version, dirty]);

  /* ---------- Recovery copy ---------- */

  const writeCopy = useCallback(() => {
    const now = latest.current;
    if (now.dirty && !writeRecovery(recoveryKey, now.version, now.data))
      toast.warning(t.editing.recoveryFull, { id: 'recovery-full' });
  }, [recoveryKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: every change of data restarts the timer
  useEffect(() => {
    if (!dirty) {
      clearRecovery(recoveryKey);
      return;
    }
    const timer = setTimeout(writeCopy, 400);
    return () => clearTimeout(timer);
  }, [data, dirty, recoveryKey, writeCopy]);

  useEffect(() => {
    window.addEventListener('pagehide', writeCopy);
    return () => {
      window.removeEventListener('pagehide', writeCopy);
      writeCopy();
    };
  }, [writeCopy]);

  /* ---------- Applying server state ---------- */

  const accept = (next: R, options: { submitted?: D; reset?: boolean } = {}) => {
    const now = latest.current;
    // Text typed while the request was running stays and remains unsaved.
    const keepLocal =
      !options.reset && (options.submitted ? now.data !== options.submitted : now.dirty);
    const nextData = keepLocal ? now.data : next.data;
    latest.current = { ...now, data: nextData, version: next.version, dirty: keepLocal };
    setRecord(next);
    setVersion(next.version);
    setData(nextData);
    if (options.reset) {
      setErrors({});
      setRecovered(null);
    }
    if (!keepLocal) clearRecovery(recoveryKey);
    source.onRecord(next);
  };

  // A newer record arrived, from a refetch or because the page was moved in the tree.
  const incoming = source.record;
  const known = record;
  useEffect(() => {
    const now = latest.current;
    if (!incoming || !known || now.busy || incoming.version <= known.version) return;
    const sameContent = isEqual(incoming.data, known.data);
    // Unsaved text stays. It may only follow to the new version if nobody changed the content,
    // and if it is not itself an older recovered copy.
    if (now.dirty && !(sameContent && now.version === known.version)) return;
    const nextData = now.dirty ? now.data : incoming.data;
    latest.current = { ...now, data: nextData, version: incoming.version };
    setRecord(incoming);
    setVersion(incoming.version);
    setData(nextData);
  }, [incoming, known]);

  /* ---------- Actions ---------- */

  const focus = (name: string, fieldLocale?: Locale) => {
    source.onFocusField?.(name);
    if (fieldLocale) setLocale(fieldLocale);
    focusField(fieldId(name, fieldLocale));
  };

  const showErrors = (next: FieldErrors) => {
    setErrors(next);
    const [name = '', part] = Object.keys(next)[0]?.split('.') ?? [];
    focus(name, part === 'vi' || part === 'en' ? part : undefined);
    toast.error(t.errors.invalid_input);
  };

  const handleFailure = (error: unknown) => {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    if (!(error instanceof ApiFailure)) return toastError(error);
    if (error.code === 'version_conflict') return setConflict(true);
    if (error.code === 'translation_missing') return setShowMissing(true);
    if (error.code === 'translation_stale') return setAskStale(true);
    if (error.code === 'slug_taken') return showErrors({ slug: t.errors.slug_taken });
    if (error.code === 'invalid_input' && error.issues.length > 0) {
      const paths = error.issues.map((issue) => issue.path.replace(/^data\./, ''));
      return showErrors(Object.fromEntries(paths.map((path) => [path, t.validation.other])));
    }
    toastError(error);
  };

  /** Runs one server action at a time and turns refusals into something the author can act on. */
  async function run(action: () => Promise<void>) {
    if (latest.current.busy) return;
    latest.current.busy = true;
    setBusy(true);
    try {
      await action();
    } catch (error) {
      handleFailure(error);
    } finally {
      latest.current.busy = false;
      setBusy(false);
    }
  }

  const setWriting = (next: Locale) => {
    saveWritingLocale(next);
    setWritingState(next);
    setLocale(next);
  };

  /** Returns null when the input is not valid. */
  async function persist(translationConfirmed = false): Promise<R | null> {
    const submitted = latest.current.data;
    const found = validate(schema, submitted);
    if (Object.keys(found).length > 0) {
      showErrors(found);
      return null;
    }
    setErrors({});
    let next: R;
    if (record)
      next = await source.save(record.id, {
        version: latest.current.version,
        data: submitted,
        translationConfirmed: translationConfirmed || isCorrection(submitted, record, writing),
      });
    else if (source.create) next = await source.create(submitted);
    else return null;
    accept(next, { submitted });
    setRecovered(null);
    return next;
  }

  /** The new record gets its own address once the whole action has finished. */
  const finishCreate = (next: R) => {
    if (!record) source.onCreated?.(next);
  };

  const save = async (options: { translationConfirmed?: boolean } = {}) => {
    let saved = false;
    await run(async () => {
      const next = await persist(options.translationConfirmed);
      if (!next) return;
      saved = true;
      toast.success(options.translationConfirmed ? t.editing.staleConfirmed : t.editing.saved);
      finishCreate(next);
    });
    return saved;
  };

  const publishSaved = async (saved: R) => {
    const { record: next, deploy } = await source.publish(saved.id, saved.version);
    accept(next);
    setShowMissing(false);
    reportDeploy(t.editing.published, deploy);
  };

  /** Resolves to false when the author changed something while `prepare` was running. */
  const fillWith = async (prepare: Prepare<D>) => {
    const before = latest.current.data;
    const change = await prepare();
    const now = latest.current.data;
    const next = change(now);
    latest.current = { ...latest.current, data: next, dirty: true };
    setData(next);
    return now === before;
  };
  /** Changes several fields at once, as soon as `prepare` has all of them. */
  const fill = (prepare: Prepare<D>) =>
    run(async () => {
      await fillWith(prepare);
    });

  /** `confirmed` says that both languages match. `prepare` may first fill in fields. */
  const publish = (options: { confirmed?: boolean; prepare?: Prepare<D> } = {}) => {
    setAskStale(false);
    return run(async () => {
      if (options.prepare && !(await fillWith(options.prepare))) {
        toast.warning(t.translate.changedMeanwhile);
        return;
      }
      if (findMissingTranslations(kind, latest.current.data).length > 0)
        return setShowMissing(true);
      const needsSave = options.confirmed || latest.current.dirty || !record;
      const saved = needsSave ? await persist(options.confirmed) : record;
      if (!saved) return;
      try {
        if (saved.staleLocale) setAskStale(true);
        else await publishSaved(saved);
      } finally {
        // The record exists now, even if publishing was refused.
        finishCreate(saved);
      }
    });
  };

  const unpublish = () =>
    run(async () => {
      if (!record) return;
      const { record: next, deploy } = await source.unpublish(record.id, latest.current.version);
      accept(next);
      reportDeploy(t.editing.unpublished, deploy);
    });

  const reload = () =>
    run(async () => {
      const next = await source.reload();
      if (next) accept(next, { reset: true });
      setConflict(false);
    });

  /** Goes back to the saved text. */
  const discard = () => {
    const saved = record?.data ?? empty;
    latest.current = { ...latest.current, data: saved, dirty: false };
    clearRecovery(recoveryKey);
    setData(saved);
    setVersion(record?.version ?? 0);
    setRecovered(null);
    setErrors({});
  };

  const update = useCallback(<N extends keyof D>(name: N, change: (value: D[N]) => D[N]) => {
    const { data: current } = latest.current;
    const next = { ...current, [name]: change(current[name]) };
    // Written before the next render, so an answer that arrives now cannot replace this change.
    latest.current = { ...latest.current, data: next, dirty: true };
    setData(next);
  }, []);
  const set = <N extends keyof D>(name: N, value: D[N]) => update(name, () => value);

  const bind = <N extends keyof D & string>(name: N) => ({
    name,
    value: data[name],
    onChange: (value: D[N]) => set(name, value),
  });

  return {
    kind,
    recoveryKey,
    record,
    data,
    set,
    update,
    bind,
    version,
    dirty,
    busy,
    errors,
    missing,
    showMissing,
    recovered,
    conflict,
    askStale,
    locale,
    setLocale,
    writing,
    setWriting,
    focus,
    accept,
    run,
    save,
    publish,
    fill,
    unpublish,
    reload,
    discard,
    isDirtyNow: () => latest.current.dirty,
    closeConflict: () => setConflict(false),
    closeStale: () => setAskStale(false),
  };
}

export type RecordEditorOf<D extends object, R extends EditableRecord<D>> = ReturnType<
  typeof useRecordEditor<D, R>
>;
/** What forms and the frame around them need, whatever else the record holds. */
export type RecordEditor<D extends object> = Omit<RecordEditorOf<D, EditableRecord<D>>, 'accept'>;
