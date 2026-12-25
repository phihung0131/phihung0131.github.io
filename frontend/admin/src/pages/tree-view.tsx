import {
  DndContext,
  type DragEndEvent,
  type DragMoveEvent,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { PageSummary } from '@portfolio/contract';
import {
  ChevronRight,
  CornerDownRight,
  FileText,
  Lock,
  MoveRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router';
import { cn } from '@/lib/cn';
import { displayText } from '@/lib/format';
import { t } from '@/strings';
import { MenuItem, MoreMenu } from '@/ui/menu';
import { StatusDot } from '@/ui/status';
import { childrenOf, type Drop, resolveDrop } from './tree';
import { useMovePage } from './use-move-page';

export type PageActions = {
  onCreate: (parent: PageSummary) => void;
  onMove: (page: PageSummary) => void;
  onTrash: (page: PageSummary) => void;
};

type DropTarget = { id: string; drop: Drop };

/** The upper and lower quarter of a row mean next to it, the middle means inside it. */
function readDrop({ active, over, activatorEvent, delta }: DragMoveEvent): DropTarget | null {
  if (!over || active.id === over.id) return null;
  const point =
    'touches' in activatorEvent
      ? (activatorEvent as TouchEvent).touches[0]
      : (activatorEvent as MouseEvent);
  if (!point) return null;
  const share = (point.clientY + delta.y - over.rect.top) / over.rect.height;
  return { id: String(over.id), drop: share < 0.28 ? 'before' : share > 0.72 ? 'after' : 'inside' };
}

export function PageTree({ pages, actions }: { pages: PageSummary[]; actions: PageActions }) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [target, setTarget] = useState<DropTarget | null>(null);
  const move = useMovePage();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  const toggle = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allowed = (event: DragMoveEvent) => {
    const next = readDrop(event);
    return next && resolveDrop(pages, String(event.active.id), next.id, next.drop) ? next : null;
  };
  const onDragEnd = (event: DragEndEvent) => {
    setTarget(null);
    const next = allowed(event);
    const page = pages.find((item) => item.id === event.active.id);
    const place = next && resolveDrop(pages, String(event.active.id), next.id, next.drop);
    if (page && place) move.mutate({ page, target: place });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragMove={(event) => {
        const next = allowed(event);
        setTarget((current) =>
          current?.id === next?.id && current?.drop === next?.drop ? current : next,
        );
      }}
      onDragEnd={onDragEnd}
      onDragCancel={() => setTarget(null)}
    >
      <Branch
        pages={pages}
        parentId={null}
        depth={0}
        collapsed={collapsed}
        onToggle={toggle}
        target={target}
        actions={actions}
      />
    </DndContext>
  );
}

type BranchProps = {
  pages: PageSummary[];
  parentId: string | null;
  depth: number;
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
  target: DropTarget | null;
  actions: PageActions;
};

function Branch({ parentId, ...shared }: BranchProps) {
  const { pages, depth, collapsed } = shared;
  return (
    <ul>
      {childrenOf(pages, parentId).map((page) => {
        const hasChildren = pages.some((item) => item.parentId === page.id);
        const open = !collapsed.has(page.id);
        return (
          <li key={page.id}>
            <Row {...shared} page={page} hasChildren={hasChildren} open={open} />
            {hasChildren && open && <Branch {...shared} parentId={page.id} depth={depth + 1} />}
          </li>
        );
      })}
    </ul>
  );
}

function Row({
  page,
  depth,
  hasChildren,
  open,
  onToggle,
  target,
  actions,
}: Omit<BranchProps, 'parentId'> & { page: PageSummary; hasChildren: boolean; open: boolean }) {
  const drag = useDraggable({ id: page.id });
  const { setNodeRef } = useDroppable({ id: page.id });
  const title = displayText(page.title);
  const drop = target?.id === page.id ? target.drop : null;
  // Deep levels stop moving to the right, so titles stay readable on a phone.
  const indent = Math.min(depth, 8) * 14;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'relative flex h-9 items-center rounded-md hover:bg-ink/6 touch:h-11',
        drop === 'inside' && 'bg-glass outline-1 -outline-offset-1 outline-accent',
        drag.isDragging && 'opacity-40',
      )}
      style={{ paddingLeft: indent }}
    >
      {drop && drop !== 'inside' && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute right-0 h-0.5 bg-accent',
            drop === 'before' ? 'top-0' : 'bottom-0',
          )}
          style={{ left: indent + 24 }}
        />
      )}
      {hasChildren ? (
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? t.pages.collapse(title) : t.pages.expand(title)}
          onClick={() => onToggle(page.id)}
          className="flex h-full w-7 shrink-0 items-center justify-center text-muted hover:text-ink touch:w-10"
        >
          <ChevronRight className={cn('size-4 transition-transform', open && 'rotate-90')} />
        </button>
      ) : (
        <span className="w-7 shrink-0 touch:w-10" />
      )}
      <NavLink
        ref={drag.setNodeRef}
        {...drag.listeners}
        draggable={false}
        to={`/pages/${page.id}`}
        title={title}
        className={({ isActive }) =>
          cn(
            'flex h-full min-w-0 flex-1 items-center gap-2 pr-1 [-webkit-touch-callout:none]',
            isActive && 'font-semibold text-accent',
          )
        }
      >
        {page.icon ? (
          <span aria-hidden className="w-4 shrink-0 text-center">
            {page.icon}
          </span>
        ) : (
          <FileText aria-hidden className="size-4 shrink-0 text-muted" />
        )}
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <PageMarks page={page} />
      </NavLink>
      <MoreMenu label={t.list.actions(title)}>
        <MenuItem onSelect={() => actions.onCreate(page)}>
          <Plus />
          {t.pages.newChild}
        </MenuItem>
        <MenuItem onSelect={() => actions.onMove(page)}>
          <MoveRight />
          {t.pages.move}
        </MenuItem>
        <MenuItem danger onSelect={() => actions.onTrash(page)}>
          <Trash2 />
          {t.pages.trash}
        </MenuItem>
      </MoreMenu>
    </div>
  );
}

function PageMarks({ page }: { page: PageSummary }) {
  const marks = t.pages.marks;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-muted">
      {page.visibility === 'private' && (
        <span title={marks.private}>
          <Lock aria-hidden className="size-3.5" />
          <span className="sr-only">{marks.private}</span>
        </span>
      )}
      {page.visibility === 'public' && page.status !== 'draft' && !page.reachable && (
        <span title={marks.unreachable} className="text-warn">
          <CornerDownRight aria-hidden className="size-3.5" />
          <span className="sr-only">{marks.unreachable}</span>
        </span>
      )}
      <span title={t.status[page.status]}>
        <StatusDot status={page.status} />
        <span className="sr-only">{t.status[page.status]}</span>
      </span>
    </span>
  );
}
