import { Link } from "react-router-dom";
import { CategoryGlyph } from "../../components";
import { formatCompact, formatCount, pluralize } from "../../lib/format";
import { shortDate } from "./RangePicker";

function niceCeil(n) {
  if (n <= 1) return 1;
  const power = 10 ** Math.floor(Math.log10(n));
  const m = n / power;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * power;
}

export function DailyBars({ points, unit = "download" }) {
  const n = points.length;
  const [first = 0, second = 0] = points.map((p) => p.count).sort((a, b) => b - a);
  const top = niceCeil(second > 0 && first > second * 3 ? second : first);
  const every = n <= 8 ? 1 : Math.ceil(n / 7);
  const ticks = [top, ...(Number.isInteger(top / 2) && top > 1 ? [top / 2] : []), 0];
  return (
    <figure className="admin-days">
      <div className="admin-days__plot" aria-hidden="true">
        <div className="admin-days__axis">
          {ticks.map((tick) => (
            <span key={tick} className="admin-days__tick tabular" style={{ bottom: `${(tick / top) * 100}%` }}>{formatCompact(tick)}</span>
          ))}
        </div>
        <div className="admin-days__area">
          {ticks.map((tick) => <span key={tick} className="admin-days__grid" style={{ bottom: `${(tick / top) * 100}%` }} />)}
          <div className="admin-days__bars">
            {points.map((point, i) => (
              <div key={point.date} className={`admin-days__col ${i < n * 0.2 ? "is-start" : i >= n * 0.8 ? "is-end" : ""}`}
                style={{ "--h": `${Math.min(point.count / top, 1) * 100}%` }}>
                <span className={`admin-days__bar ${point.count === 0 ? "is-zero" : ""} ${point.count > top ? "is-off" : ""}`} />
                <span className="admin-days__tip"><strong>{shortDate(point.date)}</strong> · {pluralize(point.count, unit)}</span>
                {(n - 1 - i) % every === 0 ? <span className="admin-days__x">{shortDate(point.date)}</span> : null}
              </div>
            ))}
          </div>
        </div>
      </div>
      {first > top ? (
        <figcaption className="admin-days__note subtle">
          One day is far above the rest, so it is drawn off the scale. Hover it for the exact number.
        </figcaption>
      ) : null}
      <table className="visually-hidden">
        <caption>{unit[0].toUpperCase() + unit.slice(1)}s per day</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Count</th></tr></thead>
        <tbody>
          {points.map((point) => <tr key={point.date}><td>{shortDate(point.date, true)}</td><td>{point.count}</td></tr>)}
        </tbody>
      </table>
    </figure>
  );
}

export function CategoryBars({ rows, unit, showZero = false }) {
  const shown = rows.filter((row) => showZero || row.count > 0).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const max = shown[0]?.count || 1;
  const empty = rows.length - shown.length;
  return (
    <div className="admin-cats">
      <ol className="admin-cats__list" role="list">
        {shown.map((row) => (
          <li key={row.categoryId} className={`admin-cats__row ${row.count ? "" : "is-zero"}`}>
            <CategoryGlyph name={row.name} size={28} />
            <Link to={`/category/${row.categoryId}`} className="admin-cats__name truncate">{row.name}</Link>
            <span className="admin-cats__track" aria-hidden="true">
              {row.count ? <span className="admin-cats__fill" style={{ width: `${Math.max((row.count / max) * 100, 1.5)}%` }} /> : null}
            </span>
            <span className="admin-cats__value tabular">
              {formatCount(row.count)}
              <span className="visually-hidden"> {row.count === 1 ? unit : `${unit}s`},</span>
              <span className="admin-cats__pct"> {row.percentage}%</span>
            </span>
          </li>
        ))}
      </ol>
      {empty ? <p className="admin-cats__empty subtle">{pluralize(empty, "category", "categories")} with no {unit}s yet</p> : null}
    </div>
  );
}

export const PanelTitles = ({ id, title, className = "", children }) => (
  <div className={`admin-panel__titles ${className}`}>
    <h2 id={id} className="admin-panel__title">{title}</h2>
    {children}
  </div>
);
