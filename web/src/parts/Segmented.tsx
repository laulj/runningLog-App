import { useEffect, useId, useRef } from 'react';
import { slidingPill } from '../kit/js/sliding-pill.js';

type Props<T extends string> = {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
};

/** shared-ui's segmented control: radio buttons, with one highlight that slides between them. */
export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const name = useId();
  useEffect(() => {
    const pill = slidingPill(ref.current!);
    return () => pill.destroy();
  }, []);
  return (
    <div ref={ref} className="ui-segmented" data-size="md" data-fill="" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label key={option.value} className="ui-segmented-item">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
