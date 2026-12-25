import type { EntryKind } from '@portfolio/contract';
import {
  AtSign,
  BadgeCheck,
  Briefcase,
  FileText,
  FolderGit2,
  GraduationCap,
  HeartHandshake,
  History,
  Images,
  Inbox,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Settings,
  Trophy,
  UserRound,
  Wrench,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { toastError } from '@/lib/errors';
import { isCollection, useAllEntries, useMe, useMessages, useSiteOrder } from '@/lib/queries';
import { closeRecovery, hasRecovery } from '@/lib/recovery';
import { THEMES, useTheme } from '@/lib/theme';
import { t } from '@/strings';
import { IconButton } from '@/ui/button';
import { useConfirm } from '@/ui/confirm';

const ICONS: Record<EntryKind, LucideIcon> = {
  profile: UserRound,
  settings: Settings,
  experience: Briefcase,
  project: FolderGit2,
  education: GraduationCap,
  certificate: BadgeCheck,
  skillGroup: Wrench,
  award: Trophy,
  activity: HeartHandshake,
  contact: AtSign,
};

type ItemProps = {
  to: string;
  icon: LucideIcon;
  count?: { value: number; label: string };
  faded?: string;
  children: ReactNode;
};

function Item({ to, icon: Icon, count, faded, children }: ItemProps) {
  return (
    <li>
      <NavLink
        to={to}
        end={to === '/'}
        className={({ isActive }) =>
          cn(
            'flex h-7.5 items-center gap-2.5 rounded-md px-3 hover:bg-ink/6 touch:h-11',
            isActive && 'bg-glass font-medium',
            faded && !isActive && 'text-muted',
          )
        }
      >
        <Icon aria-hidden className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate">
          {children}
          {faded && <span className="text-xs text-muted"> ({faded})</span>}
        </span>
        {count !== undefined && count.value > 0 && (
          <span title={count.label} className="text-xs text-muted tabular-nums">
            <span aria-hidden>{count.value}</span>
            <span className="sr-only">{count.label}</span>
          </span>
        )}
      </NavLink>
    </li>
  );
}

export function Navigation() {
  const order = useSiteOrder();
  const all = useAllEntries();
  const messages = useMessages();
  const unread = messages.data?.filter((message) => !message.read).length ?? 0;

  const entryItem = (kind: EntryKind, to: string, faded?: string) => {
    const records = all.flatMap((query) => query.data ?? []);
    const value = records.filter((r) => r.kind === kind && r.status !== 'published').length;
    const count = { value, label: t.nav.unpublished(value) };
    return (
      <Item key={kind} to={to} icon={ICONS[kind]} count={count} faded={faded}>
        {t.entries[kind].menu}
      </Item>
    );
  };

  return (
    <nav aria-label={t.nav.label} className="flex min-h-full flex-col px-2 py-3">
      <ul>
        <Item to="/" icon={LayoutDashboard}>
          {t.nav.overview}
        </Item>
        <Item to="/inbox" icon={Inbox} count={{ value: unread, label: t.nav.unread(unread) }}>
          {t.nav.inbox}
        </Item>
        <Item to="/pages" icon={FileText}>
          {t.nav.blog}
        </Item>
        <Item to="/media" icon={Images}>
          {t.nav.library}
        </Item>
        <Item to="/system" icon={History}>
          {t.nav.system}
        </Item>
      </ul>
      <h2 className="mt-4 mb-1 px-3 text-[0.8125rem] text-muted">{t.nav.site}</h2>
      <ul>
        {entryItem('profile', '/profile')}
        {entryItem('settings', '/settings')}
        {/* The same order as on the public page, so this list doubles as its table of contents. */}
        {order.map(
          ({ key, visible }) =>
            isCollection(key) &&
            entryItem(key, `/entries/${key}`, visible ? undefined : t.nav.hidden),
        )}
      </ul>
      <Account />
    </nav>
  );
}

function Account() {
  const me = useMe().data;
  const [theme, setTheme] = useTheme();
  const confirm = useConfirm();

  const logout = async () => {
    const yes =
      !hasRecovery() ||
      (await confirm({
        title: t.logout.title,
        body: t.logout.body,
        action: t.logout.action,
        danger: true,
      }));
    if (!yes) return;
    try {
      await api.logout();
    } catch (error) {
      toastError(error);
      return;
    }
    closeRecovery();
    // A full load drops every private record from memory. Leaving was confirmed already.
    window.addEventListener('beforeunload', (event) => event.stopImmediatePropagation(), {
      capture: true,
    });
    window.location.assign('/login');
  };

  return (
    <div className="mt-auto px-3 pt-4">
      <label className="flex items-center justify-between gap-2 text-[0.8125rem] text-muted">
        {t.nav.theme}
        <select
          value={theme}
          onChange={(event) => setTheme(event.target.value as typeof theme)}
          className="h-8 rounded-sm bg-transparent text-ink touch:h-11 touch:text-base"
        >
          {THEMES.map((name) => (
            <option key={name} value={name} className="bg-raised">
              {t.nav.themes[name]}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center gap-1">
        <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-muted" title={me?.email}>
          {me?.email}
        </p>
        <IconButton label={t.nav.logout} className="-mr-2" onClick={logout}>
          <LogOut />
        </IconButton>
      </div>
    </div>
  );
}
