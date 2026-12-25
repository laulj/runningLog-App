import { Fragment, useState } from 'react';
import { Link } from 'react-router';
import { api, type Run } from '../api.ts';
import { toast } from '../kit/js/toast.js';
import { Ask } from '../parts/Ask.tsx';
import { AddRun, Failure, Nothing, Page, StrategyChoice, strategyName, useChosen } from '../parts/Page.tsx';
import { useChange, useRuns, useStrategies } from '../queries.ts';
import { clock, km, monthName, runs as count, shortDay } from '../units.ts';

export function Runs() {
  const runs = useRuns(useChosen().strategy);
  const strategies = useStrategies().data;
  const [doomed, setDoomed] = useState<Run | null>(null);
  const all = runs.data ?? [];
  const metres = all.reduce((sum, run) => sum + run.distance_m, 0);
  return (
    <Page
      title="Runs"
      says={runs.data && `${count(all.length)}, ${km(metres)} km.`}
      acts={<><StrategyChoice /><AddRun /></>}
    >
      {runs.isError && <Failure error={runs.error} retry={runs.refetch} />}
      {runs.data && !all.length && <Nothing says="No runs here yet" />}
      {all.length > 0 && (
        <div className="ui-table-wrap">
          <table className="ui-table" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Day</th>
                <th role="columnheader" scope="col">Strategy</th>
                {['Distance', 'Time', 'Pace', 'Laps'].map((name) => (
                  <th key={name} role="columnheader" scope="col" data-num="">{name}</th>
                ))}
                <th role="columnheader" scope="col" data-acts=""><span className="ui-sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {all.map((run, i) => (
                <Fragment key={run.id}>
                  {run.date.slice(0, 7) !== all[i - 1]?.date.slice(0, 7) && (
                    <tr role="row" className="ui-table-group">
                      <th role="rowheader" scope="rowgroup" colSpan={7}>
                        <span>{monthName(run.date)} {run.date.slice(0, 4)}</span>
                      </th>
                    </tr>
                  )}
                  <tr role="row">
                    <td role="cell" data-main="">
                      <Link to={`/runs/${run.id}`}>{shortDay(run.date)}</Link>
                      {run.note && <small>{run.note}</small>}
                    </td>
                    <td role="cell" data-label="Strategy">{strategyName(strategies, run.strategy)}</td>
                    <td role="cell" data-num="" data-label="Distance">{km(run.distance_m)} km</td>
                    <td role="cell" data-num="" data-label="Time">{clock(run.duration_s)}</td>
                    <td role="cell" data-num="" data-label="Pace">{clock(run.pace_s)} /km</td>
                    <td role="cell" data-num="" data-label="Laps">{run.laps.length || ''}</td>
                    <td role="cell" data-acts="">
                      <Link className="ui-button" data-size="sm" to={`/runs/${run.id}`}>Edit</Link>
                      <button type="button" className="ui-button" data-size="sm" onClick={() => setDoomed(run)}>Delete</button>
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {doomed && <DeleteRun run={doomed} close={() => setDoomed(null)} />}
    </Page>
  );
}

function DeleteRun({ run, close }: { run: Run; close: () => void }) {
  const remove = useChange(api.deleteRun, () => {
    close();
    toast('Run deleted', { type: 'success' });
  });
  return (
    <Ask
      title={`Delete the run of ${shortDay(run.date)}?`}
      confirm="Delete run"
      danger
      busy={remove.isPending}
      error={remove.error?.message}
      close={close}
      submit={() => remove.mutate(run.id)}
    >
      <p className="ak-says">
        {km(run.distance_m)} km in {clock(run.duration_s)}.{run.laps.length > 0 && ' Its laps go with it.'}
      </p>
    </Ask>
  );
}
