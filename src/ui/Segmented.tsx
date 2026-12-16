import type { ReactNode } from "react";

/** A compact single-choice control. Each option is a toggle button; the group is labelled for assistive tech. */
export function Segmented<T extends string>({ label, value, options, onChange, hideLabel = true, labelIcon }: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: ReactNode; title?: string; disabled?: boolean }[];
  onChange: (value: T) => void;
  hideLabel?: boolean;
  /** Optional icon shown before a visible label. */
  labelIcon?: ReactNode;
}) {
  const id = `seg-${label.replace(/\W+/g, "-")}`;
  return (
    <div className="segmented-wrap">
      <span className={hideLabel ? "sr-only" : "segmented-label"} id={id}>{labelIcon}{label}</span>
      <div className="segmented" role="group" aria-labelledby={id}>
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={option.value === value} disabled={option.disabled}
            title={option.title} onClick={() => onChange(option.value)}>
            {option.icon}
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
