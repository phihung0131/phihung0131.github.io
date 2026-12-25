import type { VisitStats } from '@portfolio/contract';
import { type KeyboardEvent, type PointerEvent, useState } from 'react';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { t } from '@/strings';
import { niceMax } from './scale';

type Day = VisitStats['days'][number];

const HEIGHT = 96;
const dayMonth = (date: string) => date.split('-').slice(1).reverse().join('/');
const describe = (day: Day) =>
  t.visits.day(dayMonth(day.date), formatNumber(day.visits), formatNumber(day.views));

export function VisitChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const last = days.length - 1;
  const top = niceMax(Math.max(...days.map((day) => day.visits)));
  const slot = 100 / days.length;
  const shown = days[active ?? last];
  if (!shown) return null;

  const point = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * days.length);
    setActive(Math.min(last, Math.max(0, index)));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const now = active ?? last;
    const next = {
      ArrowLeft: Math.max(0, now - 1),
      ArrowRight: Math.min(last, now + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap justify-between gap-x-4">
        <h3 className="font-medium">{t.visits.chart}</h3>
        <p aria-hidden className={cn('tabular-nums', active === null && 'text-muted')}>
          {describe(shown)}
        </p>
      </div>
      <div className="flex gap-2">
        <div
          aria-hidden
          style={{ height: HEIGHT }}
          className="flex min-w-4 flex-col justify-between text-right text-xs leading-none text-muted tabular-nums"
        >
          <span>{formatNumber(top)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="slider"
            tabIndex={0}
            aria-label={t.visits.chartLabel}
            aria-valuemin={1}
            aria-valuemax={days.length}
            aria-valuenow={(active ?? last) + 1}
            aria-valuetext={describe(shown)}
            onFocus={() => setActive((now) => now ?? last)}
            onBlur={() => setActive(null)}
            onPointerDown={point}
            onPointerMove={point}
            onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
            onKeyDown={onKeyDown}
            className="touch-pan-y"
          >
            <svg
              aria-hidden="true"
              width="100%"
              height={HEIGHT}
              className="box-content block border-y border-b-edge"
            >
              {days.map((day, index) => {
                const height = day.visits === 0 ? 0 : Math.max(2, (day.visits / top) * HEIGHT);
                return (
                  <rect
                    key={day.date}
                    x={`${(index + 0.15) * slot}%`}
                    y={HEIGHT - height}
                    width={`${slot * 0.7}%`}
                    height={height && height + 4}
                    rx={2}
                    className={index === active ? 'fill-ink' : 'fill-edge'}
                  />
                );
              })}
            </svg>
          </div>
          <div aria-hidden className="mt-1 flex justify-between text-xs text-muted">
            <span>{days[0] && dayMonth(days[0].date)}</span>
            <span>{t.visits.periods.today}</span>
          </div>
        </div>
      </div>
      <details className="mt-1 text-[0.8125rem]">
        <summary className="w-fit py-1 text-muted hover:text-ink touch:py-3">
          {t.visits.table}
        </summary>
        <div className="mt-1 max-h-64 overflow-y-auto border-y">
          <table className="w-full text-right tabular-nums">
            <thead className="sticky top-0 bg-surface">
              <tr>
                <th className="py-1.5 text-left font-medium">{t.visits.columns.date}</th>
                <th className="py-1.5 font-medium">{t.visits.columns.visits}</th>
                <th className="py-1.5 pr-3 font-medium">{t.visits.columns.views}</th>
              </tr>
            </thead>
            <tbody className="divide-y border-t">
              {days.toReversed().map((day) => (
                <tr key={day.date}>
                  <td className="py-1 text-left">{dayMonth(day.date)}</td>
                  <td className="py-1">{formatNumber(day.visits)}</td>
                  <td className="py-1 pr-3">{formatNumber(day.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
