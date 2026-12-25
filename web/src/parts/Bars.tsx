import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Run, Strategy } from '../api.ts';
import { dayAndMonth, km, runs as count, shortDay } from '../units.ts';
import { strategyName } from './Page.tsx';

/** One bar for each run, oldest first. A bar is thin for a finger, so the whole field listens. */
export function Bars({ runs, strategies }: { runs: Run[]; strategies: Strategy[] | undefined }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(5000, Math.ceil(Math.max(...runs.map((run) => run.distance_m)) / 5000) * 5000);
  const last = runs.length - 1;
  const read = at === null ? undefined : runs[at];
  const inside = (i: number) => Math.min(last, Math.max(0, i));

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setAt(inside(Math.floor(((event.clientX - box.left) / box.width) * runs.length)));
  }

  function key(event: KeyboardEvent) {
    const to = { ArrowLeft: (at ?? last + 1) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: last }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setAt(inside(to));
  }

  return (
    <figure className="s-plot" data-tall="">
      <div className="s-sides" aria-hidden="true">
        <span style={{ top: 0 }}>{km(top)} km</span>
        <span style={{ top: '50%' }}>{km(top / 2)}</span>
      </div>
      <div
        className="s-field"
        role="img"
        tabIndex={0}
        aria-label={`Distance of the latest ${count(runs.length)}. The arrow keys read one at a time.`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={key}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="s-grid" d="M0 0H100M0 50H100" />
        </svg>
        <div className="s-bars" aria-hidden="true">
          {runs.map((run, i) => (
            <i key={run.id} data-on={i === (at ?? last) || undefined} style={{ height: `${(run.distance_m / top) * 100}%` }} />
          ))}
        </div>
        {read && at !== null && (
          <div className="s-tip" data-left={at > last / 2 || undefined} style={{ left: `${((at + 0.5) / runs.length) * 100}%` }} aria-hidden="true">
            <time>{shortDay(read.date)}</time>
            <span><b>{km(read.distance_m)} km</b></span>
            <span>{strategyName(strategies, read.strategy)}</span>
          </div>
        )}
      </div>
      <div className="s-marks bar-marks" aria-hidden="true">
        {runs.map((run, i) => (
          <span key={run.id} data-skip={(last - i) % 2 === 1 || undefined} style={{ left: `${((i + 0.5) / runs.length) * 100}%` }}>
            {dayAndMonth(run.date)}
          </span>
        ))}
      </div>
      <span className="ui-sr-only" aria-live="polite">{read && `${shortDay(read.date)}: ${km(read.distance_m)} km`}</span>
    </figure>
  );
}
