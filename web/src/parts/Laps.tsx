import type { Run } from '../api.ts';
import { clock, dayAndMonth, shortDay } from '../units.ts';

/** The laps of up to four runs, lined up by position. Faster is higher, and the newest run stands out. */
export function Laps({ runs }: { runs: Run[] }) {
  const all = runs.flatMap((run) => run.laps);
  const most = Math.max(...runs.map((run) => run.laps.length));
  const step = Math.max(5, Math.ceil((Math.max(...all) - Math.min(...all)) / 20) * 5);
  const low = Math.floor((Math.min(...all) - 1) / step) * step;
  const high = Math.ceil((Math.max(...all) + 1) / step) * step;
  const x = (i: number) => (i / (most - 1)) * 100;
  const y = (seconds: number) => ((seconds - low) / (high - low)) * 100;
  const sides = Array.from({ length: (high - low) / step + 1 }, (_, i) => low + i * step);
  const newest = runs.at(-1)!;

  // The names stand at the ends of their lines, moved apart where they would touch
  let above = -Infinity;
  const names = runs
    .map((run) => ({ run, top: y(run.laps.at(-1)!) }))
    .sort((a, b) => a.top - b.top)
    .map((name) => {
      above = Math.max(name.top, above + 9);
      return { ...name, top: above };
    });
  // The lowest name may have been pushed out of the drawing, so all move up by as much
  const over = Math.max(0, above - 100);

  return (
    <figure className="s-plot laps">
      <div className="s-sides" aria-hidden="true">
        {sides.map((seconds) => <span key={seconds} style={{ top: `${y(seconds)}%` }}>{clock(seconds)}</span>)}
      </div>
      <div
        className="s-field"
        role="img"
        aria-label={runs.map((run) => `${shortDay(run.date)}: ${run.laps.map(clock).join(', ')}`).join('. ')}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {sides.map((seconds) => <path key={seconds} className="s-grid" d={`M0 ${y(seconds)}H100`} />)}
          {runs.map((run) => (
            <g key={run.id} data-old={run !== newest || undefined}>
              <path className="s-line" d={run.laps.map((lap, i) => `${i ? 'L' : 'M'}${x(i)} ${y(lap)}`).join('')} />
            </g>
          ))}
        </svg>
        {newest.laps.map((lap, i) => <i key={i} className="s-dot" style={{ left: `${x(i)}%`, top: `${y(lap)}%` }} />)}
        {names.map(({ run, top }) => (
          <span
            key={run.id}
            className="s-said-here"
            data-new={run === newest || undefined}
            style={{ left: `${x(run.laps.length - 1)}%`, top: `${top - over}%` }}
            aria-hidden="true"
          >
            {dayAndMonth(run.date)}
          </span>
        ))}
      </div>
      <div className="s-marks" aria-hidden="true">
        {Array.from({ length: most }, (_, i) => (
          <span key={i} hidden={i % Math.ceil(most / 8) > 0} style={{ left: `${x(i)}%` }}>
            {most > 6 ? i + 1 : `Lap ${i + 1}`}
          </span>
        ))}
      </div>
    </figure>
  );
}
