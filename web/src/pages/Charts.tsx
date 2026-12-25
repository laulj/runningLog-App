import { Failure, Nothing, Page, StrategyChoice, useChosen } from '../parts/Page.tsx';
import { Bars } from '../parts/Bars.tsx';
import { Laps } from '../parts/Laps.tsx';
import { useRuns, useStrategies } from '../queries.ts';
import { dayAndMonth, km, runs as count, shortDay } from '../units.ts';

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

export function Charts() {
  const runs = useRuns(useChosen().strategy);
  const strategies = useStrategies().data;
  const latest = (runs.data ?? []).slice(0, 12).reverse();
  const timed = (runs.data ?? []).filter((run) => run.laps.length > 1).slice(0, 4).reverse();
  return (
    <Page title="Charts" says="Your latest runs, the newest in full colour." acts={<StrategyChoice />}>
      {runs.isError && <Failure error={runs.error} retry={runs.refetch} />}
      {runs.data?.length === 0 && <Nothing says="Nothing to draw yet" />}
      {latest.length > 0 && (
        <div className="stack">
          <section className="ui-card s-first">
            <h2 className="s-lead">{km(sum(latest.map((run) => run.distance_m)))} km over your last {count(latest.length)}.</h2>
            <Bars runs={latest} strategies={strategies} />
            <details className="ui-disclosure">
              <summary className="ui-disclosure-summary">The same as a table</summary>
              <div className="ui-disclosure-body">
                <table className="s-plain-table">
                  <tbody>
                    {latest.map((run) => (
                      <tr key={run.id}><th scope="row">{shortDay(run.date)}</th><td>{km(run.distance_m)} km</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
          <section className="ui-card s-first">
            <h2 className="s-lead">{lapsSay(timed)}</h2>
            {timed.length > 0 ? <Laps runs={timed} /> : <p className="s-plain">Add laps to a run and they show here.</p>}
          </section>
        </div>
      )}
    </Page>
  );
}

/** Only laps over the same distance can be compared. */
function lapsSay(timed: { date: string; laps: number[]; distance_m: number }[]) {
  const [first, last] = [timed[0], timed.at(-1)];
  if (!first || !last) return 'No laps yet.';
  const alike = first !== last && first.laps.length === last.laps.length && first.distance_m === last.distance_m;
  const faster = alike ? sum(first.laps) - sum(last.laps) : 0;
  return faster > 0
    ? `Your laps are ${faster} ${faster === 1 ? 'second' : 'seconds'} faster in all than on ${dayAndMonth(first.date)}.`
    : 'Time for each lap.';
}
