import { useState } from "react";

const PRESETS = [["7d", "7 days"], ["30d", "30 days"], [null, "Custom"]];
const isoDay = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);

export const rangeLabel = (p) => (p.range ? (p.range === "30d" ? "Last 30 days" : "Last 7 days") : `${shortDate(p.from)} – ${shortDate(p.to)}`);

export const shortDate = (iso, withYear = false) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear && { year: "numeric" }), timeZone: "UTC" });

export function RangePicker({ value, onChange, label }) {
  const custom = !value.range;
  const [draft, setDraft] = useState(() => ({ from: value.from || isoDay(29), to: value.to || isoDay() }));
  const invalid = draft.from && draft.to && draft.from > draft.to;
  const setDates = (next) => {
    setDraft(next);
    if (next.from && next.to && next.from <= next.to) onChange(next);
  };
  return (
    <div className="admin-range">
      <div className="tabs tabs--segmented admin-range__seg" role="group" aria-label={label}>
        {PRESETS.map(([range, text]) => {
          const on = range ? value.range === range : custom;
          return (
            <button key={text} type="button" className={`tab ${on ? "is-active" : ""}`} aria-pressed={on}
              onClick={() => (range ? onChange({ range }) : !custom && onChange({ ...draft }))}>
              {text}
            </button>
          );
        })}
      </div>
      {custom ? (
        <div className="admin-range__dates">
          <input type="date" className="input admin-range__date" aria-label="From" value={draft.from} max={draft.to || isoDay()}
            onChange={(e) => setDates({ ...draft, from: e.target.value })} aria-invalid={invalid || undefined} />
          <span className="subtle" aria-hidden="true">–</span>
          <input type="date" className="input admin-range__date" aria-label="To" value={draft.to} min={draft.from} max={isoDay()}
            onChange={(e) => setDates({ ...draft, to: e.target.value })} aria-invalid={invalid || undefined} />
        </div>
      ) : null}
      {invalid ? <p className="field__error admin-range__error" role="alert">The start date must be on or before the end date.</p> : null}
    </div>
  );
}
