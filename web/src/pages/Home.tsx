import { Link } from 'react-router';
import type { Run } from '../api.ts';
import { Icon, ICON } from '../parts/Icon.tsx';
import { AddRun, Failure, Page, StrategyChoice, strategyName, useChosen } from '../parts/Page.tsx';
import { useRuns, useStrategies, useSummary } from '../queries.ts';
import { calendar, clock, km, longDay, monthFrom, monthName, runs as count, shortDay, today } from '../units.ts';

export function Home() {
  const chosen = useChosen();
  const now = today();
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(chosen.month ?? '') ? chosen.month! : now.slice(0, 7);
  const runs = useRuns(chosen.strategy);
  const summary = useSummary(chosen.strategy, month);
  const strategies = useStrategies().data;
  const failed = runs.error ?? summary.error;
  const name = monthName(month);
  const go = (by: number) => {
    const to = monthFrom(month, by);
    chosen.change('month', to === now.slice(0, 7) ? '' : to);
  };
  return (
    <Page
      title={`${name} ${month.slice(0, 4)}`}
      says={`Today is ${longDay(now)}.`}
      acts={
        <>
          <StrategyChoice />
          <button type="button" className="ui-button" data-icon-only="" aria-label="Month before" onClick={() => go(-1)}>
            <Icon d={ICON.back} />
          </button>
          <button type="button" className="ui-button" data-icon-only="" aria-label="Month after" onClick={() => go(1)}>
            <Icon d={ICON.next} />
          </button>
          <AddRun />
        </>
      }
    >
      {failed ? (
        <Failure error={failed} retry={() => Promise.all([runs.refetch(), summary.refetch()])} />
      ) : (
        runs.data && summary.data && (
          <div className="s-here">
            <div className="s-first ui-card">
              <h2 className="s-lead">
                {summary.data.pace_s === null
                  ? `No runs in ${name}.`
                  : `${km(summary.data.distance_m)} km in ${count(summary.data.runs)}, at ${clock(summary.data.pace_s)} a kilometre.`}
              </h2>
              <Month month={month} name={name} now={now} runs={runs.data} />
            </div>
            <ul className="s-beside ui-card" aria-label="In short">
              <Fact name="Time running" says={clock(summary.data.duration_s)}>{name}</Fact>
              {summary.data.longest && (
                <Fact name="Longest run" says={`${km(summary.data.longest.distance_m)} km`}>
                  {shortDay(summary.data.longest.date)}, {clock(summary.data.longest.duration_s)}
                </Fact>
              )}
              {summary.data.fastest_5k && (
                <Fact name="Fastest 5 km" says={clock(summary.data.fastest_5k.duration_s)}>
                  {shortDay(summary.data.fastest_5k.date)}, {clock(summary.data.fastest_5k.pace_s)} a kilometre
                </Fact>
              )}
              {runs.data[0] && (
                <Fact name="Last run" says={`${km(runs.data[0].distance_m)} km`}>
                  {shortDay(runs.data[0].date)}, {strategyName(strategies, runs.data[0].strategy)}
                </Fact>
              )}
            </ul>
          </div>
        )
      )}
    </Page>
  );
}

const Fact = ({ name, says, children }: { name: string; says: string; children: React.ReactNode }) => (
  <li><span>{name}</span><b>{says}</b><small>{children}</small></li>
);

function Month({ month, name, now, runs }: { month: string; name: string; now: string; runs: Run[] }) {
  return (
    <div className="month" role="group" aria-label={`${name}, kilometres on each day`}>
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <b key={day}>{day}</b>)}
      {calendar(month).map((day, i) => {
        if (!day) return <div key={i} className="out" />;
        const here = runs.filter((run) => run.date === day).reverse();
        return (
          <div key={i} data-ran={here.length > 0 || undefined} data-now={day === now || undefined}>
            <span>{Number(day.slice(8))}</span>
            {here.map((run) => (
              <Link key={run.id} to={`/runs/${run.id}`} aria-label={`${longDay(day)}, ${km(run.distance_m)} km in ${clock(run.duration_s)}`}>
                {km(run.distance_m)}
              </Link>
            ))}
          </div>
        );
      })}
    </div>
  );
}
