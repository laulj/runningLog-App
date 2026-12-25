import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { Strategy } from '../api.ts';
import { useStrategies } from '../queries.ts';

/** One page of the app: its name, one sentence, and what can be done there. */
export function Page({ title, says, acts, children }: {
  title: string;
  says?: string;
  acts?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="s-page">
      <title>{`${title} | Running Log`}</title>
      <header className="ak-head">
        <div>
          <h1>{title}</h1>
          {says && <p>{says}</p>}
        </div>
        {acts && <div className="ak-row">{acts}</div>}
      </header>
      {children}
    </section>
  );
}

/** The chosen strategy is part of the address, so that back, refresh and the other pages keep it. */
export function useChosen() {
  const [search, setSearch] = useSearchParams();
  const change = (name: string, value: string) =>
    setSearch((old) => {
      if (value) old.set(name, value);
      else old.delete(name);
      return old;
    }, { replace: true });
  return { strategy: search.get('strategy') ?? '', month: search.get('month'), change };
}

export function StrategyChoice() {
  const { strategy, change } = useChosen();
  const strategies = useStrategies().data ?? [];
  return (
    <select
      className="ui-input"
      aria-label="Strategy"
      value={strategy}
      onChange={(event) => change('strategy', event.target.value)}
    >
      <option value="">All strategies</option>
      {strategies.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}
      <option value="none">Without a strategy</option>
    </select>
  );
}

export const strategyName = (strategies: Strategy[] | undefined, id: number | null) =>
  strategies?.find((one) => one.id === id)?.name ?? 'No strategy';

export function AddRun() {
  const { strategy } = useChosen();
  const search = strategy && strategy !== 'none' ? `?strategy=${strategy}` : '';
  return <Link className="ui-button" data-variant="primary" to={`/runs/new${search}`}>Add run</Link>;
}

export const Nothing = ({ says }: { says: string }) => (
  <div className="s-nothing">
    <h2 className="s-title">{says}</h2>
    <AddRun />
  </div>
);

export const Failure = ({ error, retry }: { error: Error; retry: () => unknown }) => (
  <div className="s-nothing" role="alert">
    <h2 className="s-title">{error.message}</h2>
    <button type="button" className="ui-button" onClick={retry}>Try again</button>
  </div>
);
