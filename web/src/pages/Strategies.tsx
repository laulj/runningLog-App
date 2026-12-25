import { useState } from 'react';
import { Link } from 'react-router';
import { api, fieldErrors, type Strategy } from '../api.ts';
import { toast } from '../kit/js/toast.js';
import { Ask } from '../parts/Ask.tsx';
import { Field } from '../parts/Field.tsx';
import { Failure, Page } from '../parts/Page.tsx';
import { useChange, useRuns, useStrategies } from '../queries.ts';
import { km, pace, runs as count } from '../units.ts';

type Open = { what: 'edit'; strategy?: Strategy } | { what: 'delete'; strategy: Strategy; runs: number };

export function Strategies() {
  const strategies = useStrategies();
  const runs = useRuns();
  const [open, setOpen] = useState<Open | null>(null);
  const all = runs.data;
  const failed = strategies.error ?? runs.error;
  const close = () => setOpen(null);
  return (
    <Page
      title="Strategies"
      says="A name for each way you train. Deleting one keeps its runs."
      acts={
        <button type="button" className="ui-button" data-variant="primary" onClick={() => setOpen({ what: 'edit' })}>
          Add strategy
        </button>
      }
    >
      {failed && <Failure error={failed} retry={() => Promise.all([strategies.refetch(), runs.refetch()])} />}
      {strategies.data?.length === 0 && <div className="s-nothing"><h2 className="s-title">No strategies yet</h2></div>}
      {strategies.data && strategies.data.length > 0 && all && (
        <div className="ui-table-wrap">
          <table className="ui-table" role="table">
            <thead role="rowgroup">
              <tr role="row">
                <th role="columnheader" scope="col">Name</th>
                {['Runs', 'Distance', 'Pace'].map((name) => (
                  <th key={name} role="columnheader" scope="col" data-num="">{name}</th>
                ))}
                <th role="columnheader" scope="col" data-acts=""><span className="ui-sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {strategies.data.map((strategy) => {
                const own = all.filter((run) => run.strategy === strategy.id);
                const metres = own.reduce((sum, run) => sum + run.distance_m, 0);
                const seconds = own.reduce((sum, run) => sum + run.duration_s, 0);
                return (
                  <tr key={strategy.id} role="row">
                    <td role="cell" data-main="">
                      <Link to={`/runs?strategy=${strategy.id}`}>{strategy.name}</Link>
                      {strategy.description && <small>{strategy.description}</small>}
                    </td>
                    <td role="cell" data-num="" data-label="Runs">{own.length}</td>
                    <td role="cell" data-num="" data-label="Distance">{km(metres)} km</td>
                    <td role="cell" data-num="" data-label="Pace">{metres ? `${pace(metres, seconds)} /km` : ''}</td>
                    <td role="cell" data-acts="">
                      <button type="button" className="ui-button" data-size="sm" onClick={() => setOpen({ what: 'edit', strategy })}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="ui-button"
                        data-size="sm"
                        onClick={() => setOpen({ what: 'delete', strategy, runs: own.length })}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {open?.what === 'edit' && <EditStrategy {...(open.strategy && { strategy: open.strategy })} close={close} />}
      {open?.what === 'delete' && <DeleteStrategy strategy={open.strategy} runs={open.runs} close={close} />}
    </Page>
  );
}

function EditStrategy({ strategy, close }: { strategy?: Strategy; close: () => void }) {
  const save = useChange(api.saveStrategy, () => {
    close();
    toast('Strategy saved', { type: 'success' });
  });
  const wrong = fieldErrors(save.error);
  return (
    <Ask
      title={strategy ? `Edit ${strategy.name}` : 'Add a strategy'}
      confirm={strategy ? 'Save' : 'Add strategy'}
      busy={save.isPending}
      error={Object.keys(wrong).length ? undefined : save.error?.message}
      close={close}
      submit={(form) =>
        save.mutate({
          ...(strategy && { id: strategy.id }),
          name: String(form.get('name')),
          description: String(form.get('description')),
        })
      }
    >
      <Field label="Name" error={wrong.name}>
        <input className="ui-input" name="name" defaultValue={strategy?.name} maxLength={150} autoComplete="off" required autoFocus />
      </Field>
      <Field label="Description (optional)" error={wrong.description}>
        <input className="ui-input" name="description" defaultValue={strategy?.description} autoComplete="off" />
      </Field>
    </Ask>
  );
}

function DeleteStrategy({ strategy, runs, close }: { strategy: Strategy; runs: number; close: () => void }) {
  const remove = useChange(api.deleteStrategy, () => {
    close();
    toast('Strategy deleted', { type: 'success' });
  });
  return (
    <Ask
      title={`Delete ${strategy.name}?`}
      confirm="Delete strategy"
      danger
      busy={remove.isPending}
      error={remove.error?.message}
      close={close}
      submit={() => remove.mutate(strategy.id)}
    >
      <p className="ak-says">
        {runs ? `Its ${count(runs)} ${runs === 1 ? 'stays' : 'stay'} in your log, without a strategy.` : 'It has no runs.'}
      </p>
    </Ask>
  );
}
