import {
  COLLECTION_KINDS,
  ENTRY_KINDS,
  type EntryKind,
  type EntryRecord,
  type PageSummary,
  SECTION_KEYS,
} from '@portfolio/contract';
import { QueryClient, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false }, mutations: { retry: 0 } },
});

export const keys = {
  me: ['me'],
  entries: (kind: EntryKind) => ['entries', kind],
  pages: ['pages'],
  page: (id: string) => ['page', id],
  revisions: (id: string) => ['page', id, 'revisions'],
  trash: ['trash'],
  media: ['media'],
  messages: ['messages'],
  sessions: ['sessions'],
  audit: ['audit'],
} as const;

export const useMe = () => useQuery({ queryKey: keys.me, queryFn: api.me, staleTime: Infinity });
export const useEntries = <K extends EntryKind>(kind: K) =>
  useQuery({ queryKey: keys.entries(kind), queryFn: () => api.entries.list(kind) });
export const useAllEntries = () =>
  useQueries({
    queries: ENTRY_KINDS.map((kind) => ({
      queryKey: keys.entries(kind),
      queryFn: () => api.entries.list(kind),
      staleTime: 60_000,
    })),
  });
export const usePages = () => useQuery({ queryKey: keys.pages, queryFn: api.pages.list });
export const useMedia = () =>
  useQuery({ queryKey: keys.media, queryFn: api.media.list, staleTime: 60_000 });
export const useMessages = () =>
  useQuery({ queryKey: keys.messages, queryFn: api.messages.list, staleTime: 30_000 });

/** Always fetched again: a background deploy can fail without any other sign. */
export const useAudit = () => useQuery({ queryKey: keys.audit, queryFn: api.audit });

/** Puts a changed record into the cached list, so every screen shows it without a refetch. */
export function useStoreEntry<K extends EntryKind>(kind: K) {
  const client = useQueryClient();
  return (record: EntryRecord<K>) =>
    client.setQueryData<EntryRecord<K>[]>(keys.entries(kind), (list = []) =>
      list.some((item) => item.id === record.id)
        ? list.map((item) => (item.id === record.id ? record : item))
        : [...list, record],
    );
}

export function useStorePage() {
  const client = useQueryClient();
  return (page: PageSummary) => {
    client.setQueryData(keys.page(page.id), page);
    // Descendants may become reachable or unreachable, so the list is fetched again.
    void client.invalidateQueries({ queryKey: keys.pages });
  };
}

export type SectionKey = (typeof SECTION_KEYS)[number];

/** Collections in the order in which the public page shows them. */
export function useSiteOrder(): { key: SectionKey; visible: boolean }[] {
  const { data } = useEntries('settings');
  const all = SECTION_KEYS.map((key) => ({ key, visible: true }));
  return data?.[0]?.data.sections ?? all;
}

export const isCollection = (
  value: string | undefined,
): value is (typeof COLLECTION_KINDS)[number] =>
  (COLLECTION_KINDS as readonly (string | undefined)[]).includes(value);
