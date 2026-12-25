import type { PageSummary } from '@portfolio/contract';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, useMatch, useNavigate } from 'react-router';
import { WITHOUT_ASKING } from '@/editing/leave-guard';
import { cn } from '@/lib/cn';
import { usePages } from '@/lib/queries';
import { t } from '@/strings';
import { Button } from '@/ui/button';
import { ScreenTitle } from '@/ui/layout';
import { Empty, Loaded } from '@/ui/state';
import { CreatePageDialog } from './create-dialog';
import { MoveDialog } from './move-dialog';
import { PageTree } from './tree-view';
import { useTrashPage } from './use-trash-page';

/** The tree stays beside the page. On phones and tablets it is a screen of its own. */
export function PagesLayout() {
  const query = usePages();
  const pages = query.data ?? [];
  const openId = useMatch('/pages/:id')?.params.id;
  const navigate = useNavigate();
  const trash = useTrashPage(pages);
  const [createIn, setCreateIn] = useState<PageSummary | null | undefined>();
  const [moving, setMoving] = useState<PageSummary | null>(null);

  const onTrash = async (page: PageSummary) => {
    const gone = await trash(page);
    // Unsaved text stays in the recovery copy and comes back if the page is restored.
    if (openId && gone.includes(openId)) navigate('/pages', { state: WITHOUT_ASKING });
  };

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[19rem_minmax(0,1fr)]">
      <aside
        className={cn(
          'border-r pb-4 lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto',
          openId && 'hidden',
        )}
      >
        <header className="mb-3 flex min-h-16 items-center justify-between gap-2 border-b px-4 py-2 sm:px-8 lg:pr-4">
          <ScreenTitle>{t.pages.title}</ScreenTitle>
          <Button size="sm" onClick={() => setCreateIn(null)}>
            <Plus />
            {t.pages.newSpace}
          </Button>
        </header>
        <Loaded query={query}>
          {(all) =>
            all.length === 0 ? (
              <div className="px-4 sm:px-8">
                <Empty title={t.pages.empty} body={t.pages.emptyBody} />
              </div>
            ) : (
              <nav aria-label={t.pages.tree} className="px-2 sm:px-6 lg:pr-2">
                <PageTree
                  pages={all}
                  actions={{ onCreate: setCreateIn, onMove: setMoving, onTrash }}
                />
              </nav>
            )
          }
        </Loaded>
        <Link
          to="/trash"
          className="mt-4 flex h-9 items-center gap-2 px-4 text-muted hover:text-ink sm:px-8 touch:h-11"
        >
          <Trash2 aria-hidden className="size-4" />
          {t.nav.trash}
        </Link>
      </aside>
      <div className="min-w-0">
        <Outlet />
      </div>
      {createIn !== undefined && (
        <CreatePageDialog parent={createIn} onClose={() => setCreateIn(undefined)} />
      )}
      {moving && (
        <MoveDialog key={moving.id} page={moving} pages={pages} onClose={() => setMoving(null)} />
      )}
    </div>
  );
}

export const NoPageOpen = () => (
  <div className="hidden px-8 py-6 lg:block">
    <Empty title={t.pages.pick} body={t.pages.pickBody} />
  </div>
);
