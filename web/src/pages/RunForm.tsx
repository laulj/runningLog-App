import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, fieldErrors, type Run } from '../api.ts';
import { toast } from '../kit/js/toast.js';
import { Field } from '../parts/Field.tsx';
import { Icon, ICON } from '../parts/Icon.tsx';
import { Failure, Page, useChosen } from '../parts/Page.tsx';
import { useChange, useRuns, useStrategies } from '../queries.ts';
import { clock, km, pace, readClock, readKm, today } from '../units.ts';

export function NewRun() {
  return <RunForm />;
}

export function EditRun() {
  const { id } = useParams();
  const runs = useRuns();
  if (runs.isError) return <Failure error={runs.error} retry={runs.refetch} />;
  if (!runs.data) return null;
  const run = runs.data.find((one) => one.id === Number(id));
  if (run) return <RunForm key={run.id} run={run} />;
  return (
    <Page title="No such run" says="It may have been deleted.">
      <div><Link className="ui-button" to="/runs">See all runs</Link></div>
    </Page>
  );
}

function RunForm({ run }: { run?: Run }) {
  const chosen = useChosen().strategy;
  const strategies = useStrategies().data ?? [];
  const navigate = useNavigate();
  const [day, setDay] = useState(run?.date ?? today());
  const [strategy, setStrategy] = useState(run ? String(run.strategy ?? '') : chosen);
  const [distance, setDistance] = useState(run ? km(run.distance_m) : '');
  const [time, setTime] = useState(run ? clock(run.duration_s) : '');
  const [note, setNote] = useState(run?.note ?? '');
  const [laps, setLaps] = useState(run?.laps.map(clock) ?? []);
  const [wrong, setWrong] = useState<Record<string, string>>({});
  const lapInputs = useRef<HTMLFieldSetElement>(null);
  const save = useChange(api.saveRun, () => {
    toast('Run saved', { type: 'success' });
    void navigate('/runs');
  });

  const metres = readKm(distance);
  const seconds = readClock(time);
  const typed = laps.filter((lap) => lap.trim());
  const known = typed.map(readClock);

  function submit() {
    const found: Record<string, string> = {};
    if (!day) found.date = 'Pick the day you ran.';
    if (!metres) found.distance_m = 'Type a distance above 0, such as 5 or 7.5.';
    if (!seconds) found.duration_s = 'Type it as 25:30 or 1:10:00.';
    if (known.includes(null)) found.laps = 'Type each lap as 5:00.';
    setWrong(found);
    if (Object.keys(found).length || !metres || !seconds) return;
    save.mutate(
      {
        ...(run && { id: run.id }),
        date: day,
        strategy: strategy ? Number(strategy) : null,
        distance_m: metres,
        duration_s: seconds,
        laps: known as number[],
        note,
      },
      { onError: (error) => setWrong(fieldErrors(error)) },
    );
  }

  function addLap() {
    setLaps([...laps, '']);
    requestAnimationFrame(() => [...lapInputs.current!.querySelectorAll('input')].at(-1)?.focus());
  }

  return (
    <>
      <div className="s-back">
        <Link className="ui-button" data-variant="ghost" to="/runs"><Icon d={ICON.back} />Runs</Link>
      </div>
      <Page title={run ? 'Change run' : 'Add run'}>
        <form
          className="ui-card s-first"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <div className="run-form">
            <Field label="Day" error={wrong.date}>
              <input className="ui-input" type="date" value={day} onChange={(event) => setDay(event.target.value)} />
            </Field>
            <Field label="Strategy" error={wrong.strategy}>
              <select className="ui-input" value={strategy} onChange={(event) => setStrategy(event.target.value)}>
                <option value="">No strategy</option>
                {strategies.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}
              </select>
            </Field>
            <Field label="Distance in km" error={wrong.distance_m}>
              <input
                className="ui-input"
                inputMode="decimal"
                placeholder="5"
                autoComplete="off"
                value={distance}
                onChange={(event) => setDistance(event.target.value)}
              />
            </Field>
            <Field label="Time" error={wrong.duration_s}>
              <input
                className="ui-input"
                placeholder="25:30"
                autoComplete="off"
                value={time}
                onChange={(event) => setTime(event.target.value)}
              />
            </Field>
            <p className="pace" data-wide=""><b>{metres && seconds ? pace(metres, seconds) : '-:--'}</b> a kilometre</p>
            <fieldset ref={lapInputs} className="laps-in" data-wide="">
              <legend className="ui-field-label">Laps</legend>
              {laps.map((lap, i) => (
                <div key={i}>
                  <label htmlFor={`lap-${i}`}>Lap {i + 1}</label>
                  <input
                    className="ui-input"
                    id={`lap-${i}`}
                    placeholder="5:00"
                    autoComplete="off"
                    aria-invalid={(wrong.laps && lap.trim() && !readClock(lap)) ? true : undefined}
                    value={lap}
                    onChange={(event) => setLaps(laps.map((old, k) => (k === i ? event.target.value : old)))}
                  />
                  <button
                    type="button"
                    className="ui-button"
                    data-variant="ghost"
                    aria-label={`Remove lap ${i + 1}`}
                    onClick={() => setLaps(laps.filter((_, k) => k !== i))}
                  >
                    Remove
                  </button>
                </div>
              ))}
              {wrong.laps && <span className="ui-field-error" role="alert">{wrong.laps}</span>}
              <span><button type="button" className="ui-button" onClick={addLap}>Add lap</button></span>
            </fieldset>
            <Field label="Note" error={wrong.note} wide>
              <input className="ui-input" maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
            {save.isError && <p className="ui-field-error" role="alert" data-wide="">{save.error.message}</p>}
            <div className="ak-row" data-wide="">
              <button type="submit" className="ui-button" data-variant="primary" data-size="lg" disabled={save.isPending}>
                Save run
              </button>
              <Link className="ui-button" data-size="lg" to="/runs">Cancel</Link>
            </div>
          </div>
        </form>
      </Page>
    </>
  );
}
