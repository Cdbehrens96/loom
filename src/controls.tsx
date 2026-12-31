import { useState, type ReactNode } from 'react';

const storageKey = (id: string) => 'loom:section:' + id;

/** A collapsible group of controls. Remembers whether it was left open. */
export function Section({
  id,
  title,
  initial = true,
  children,
}: {
  id: string;
  title: string;
  initial?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(() => {
    try {
      const stored = localStorage.getItem(storageKey(id));
      return stored === null ? initial : stored === 'open';
    } catch {
      return initial;
    }
  });
  return (
    <details
      open={open}
      onToggle={({ currentTarget }) => {
        if (currentTarget.open === open) return;
        setOpen(currentTarget.open);
        try {
          localStorage.setItem(storageKey(id), currentTarget.open ? 'open' : 'closed');
        } catch {
          /* The section still works without storage. */
        }
      }}
    >
      <summary>{title}</summary>
      <div className="section-body">{children}</div>
    </details>
  );
}

export function Slider({
  id,
  label,
  min,
  max,
  step = 1,
  value,
  display,
  disabled,
  random,
  onChange,
}: {
  id: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  display: string;
  disabled?: boolean;
  /** Whether a new quilt picks a fresh value. */
  random?: { checked: boolean; onChange: (checked: boolean) => void };
  onChange: (value: number) => void;
}) {
  return (
    <div className="sh-field">
      <div className="range-label">
        <span className="range-name">
          {random && (
            <input
              type="checkbox"
              checked={random.checked}
              aria-label={`Randomize ${label.toLowerCase()} for each new quilt`}
              title="Randomize for each new quilt"
              onChange={({ target }) => random.onChange(target.checked)}
            />
          )}
          <label className="sh-label" htmlFor={id}>
            {label}
          </label>
        </span>
        <output htmlFor={id}>{display}</output>
      </div>
      <input
        id={id}
        className="sh-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={display}
        onChange={({ target }) => onChange(Number(target.value))}
      />
    </div>
  );
}
