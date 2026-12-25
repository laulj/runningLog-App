import { cloneElement, useId, type ReactElement } from 'react';

type Control = { id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string };

/** A label, its one input or select, and what is wrong with it. */
export function Field({ label, error, hint, wide, children }: {
  label: string;
  error?: string | undefined;
  hint?: string;
  wide?: boolean;
  children: ReactElement<Control>;
}) {
  const id = useId();
  const says = error ?? hint;
  return (
    <div className="ui-field" data-wide={wide || undefined}>
      <label className="ui-field-label" htmlFor={id}>{label}</label>
      {cloneElement(children, { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': says && `${id}-says` })}
      {says && <span className={error ? 'ui-field-error' : 'ui-field-help'} id={`${id}-says`}>{says}</span>}
    </div>
  );
}
