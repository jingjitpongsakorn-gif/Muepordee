import type { ComponentChildren } from "preact";
import { Icon } from "./art.tsx";
import type { CopyText } from "./copy.ts";

/** Big minus / number / plus. The buttons stop at the limits, so a wrong number cannot be picked. */
export function Stepper({ t, label, hint, value, min, max, step = 1, onChange }: {
  t: CopyText;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (n: number) => void;
}) {
  return (
    <div class="stepper" role="group" aria-label={label}>
      <div class="stepper-text">
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </div>
      <button type="button" class="round" aria-label={`${t.less} ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        <Icon name="minus" />
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" class="round" aria-label={`${t.more} ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        <Icon name="plus" />
      </button>
    </div>
  );
}

export interface Choice<T extends string> {
  value: T;
  title: string;
  hint?: string;
  /** Short good news under the hint, such as "adds 8 dishes". */
  extra?: string | undefined;
  /** Small drawing at the end of the row. */
  art?: ComponentChildren;
}

function RowText({ title, hint, extra, art }: Pick<Choice<string>, "title" | "hint" | "extra" | "art">) {
  return (
    <>
      <span class="choice-text">
        <b>{title}</b>
        {hint && <small>{hint}</small>}
        {extra && <small class="extra">{extra}</small>}
      </span>
      {art}
    </>
  );
}

/** Any number of answers, as rows of one list (real checkboxes underneath). */
export function Checks<T extends string>({ legend, options, values, onToggle }: {
  legend: string;
  options: readonly Choice<T>[];
  values: readonly T[];
  onToggle: (v: T) => void;
}) {
  return (
    <fieldset class="choices">
      <legend>{legend}</legend>
      <div class="choice-list">
        {options.map((o) => (
          <label key={o.value} class="choice">
            <input type="checkbox" value={o.value} checked={values.includes(o.value)} onChange={() => onToggle(o.value)} />
            <span class="tick box">
              <Icon name="check" />
            </span>
            <RowText {...o} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** One answer out of a few, as rows of one list (real radio buttons underneath). */
export function Choices<T extends string>({ name, legend, options, value, onChange }: {
  name: string;
  legend: string;
  options: readonly Choice<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset class="choices">
      <legend>{legend}</legend>
      <div class="choice-list">
        {options.map((o) => (
          <label key={o.value} class="choice">
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span class="tick">
              <Icon name="check" />
            </span>
            <RowText {...o} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A small on/off button. */
export function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: ComponentChildren }) {
  return (
    <button type="button" class="pick" aria-pressed={on} onClick={onClick}>
      {on && <Icon name="check" />}
      {children}
    </button>
  );
}
