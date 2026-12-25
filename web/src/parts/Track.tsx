import { clock } from '../units.ts';

const [CX, CY] = [600, 520]; // the middle of the bend is the corner of the drawing
const LANES = [230, 290, 350, 410, 470];
const LINES = [200, 260, 320, 380, 440, 500];

/** The point on a circle around the middle, `degrees` past the start line. */
function at(radius: number, degrees: number): [number, number] {
  const angle = (degrees * Math.PI) / 180;
  return [CX - radius * Math.cos(angle), CY - radius * Math.sin(angle)];
}

/** One session on the bend of a running track. The slowest session of the set fills the bend. */
export function Track({ day, laps, slowest }: { day: string; laps: number[]; slowest: number }) {
  let ran = 0;
  const marks = laps.map((lap) => ({ lap, angle: 8 + ((ran += lap) / slowest) * 76 }));
  const [start, end] = [at(350, 8), at(350, marks.at(-1)!.angle)];
  const says = `${day}: 5 km in ${clock(ran)}. Laps ${laps.map(clock).join(', ')}.`;
  return (
    <>
      <svg viewBox="0 0 600 520" role="img" aria-label={says}>
        {LANES.map((r, i) => <circle key={r} className="lane" data-odd={i % 2 || undefined} cx={CX} cy={CY} r={r} />)}
        <circle className="grass" cx={CX} cy={CY} r={200} />
        {LINES.map((r) => <circle key={r} className="rule" cx={CX} cy={CY} r={r} />)}
        <path className="rule start" d={`M${at(200, 6)}L${at(500, 6)}`} />
        <path className="ran" d={`M${start}A350 350 0 0 1 ${end}`} />
        {marks.map(({ lap, angle }, i) => {
          const [x, y] = at(350, angle);
          const [textX, textY] = at(290, angle - 7);
          return (
            <g key={i}>
              <circle className="mark" cx={x} cy={y} r={i === laps.length - 1 ? 14 : 9} />
              <text x={textX} y={textY}>{clock(lap)}</text>
            </g>
          );
        })}
        <text className="sum" x={512} y={446}>{clock(ran)}</text>
        <text x={512} y={497}>5 km</text>
      </svg>
      <p className="ui-sr-only" aria-live="polite">{says}</p>
    </>
  );
}
