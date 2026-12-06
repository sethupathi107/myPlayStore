import { useEffect, useMemo, useState } from "react";
import { errorMessage, monitorApi } from "../../api";
import { PageHeader, Stat } from "../../components";
import { formatCount } from "../../lib/format";
import { usePageTitle } from "../../lib/hooks";
import "../../features/admin/admin.css";

const INTERVALS = [1, 2, 5, 10, 30];
const STORE_KEY = "hommer-monitor-interval";
const savedInterval = () => {
  try {
    const v = Number(localStorage.getItem(STORE_KEY));
    return INTERVALS.includes(v) ? v : 2;
  } catch {
    return 2;
  }
};
const pct = (part, whole) => (whole ? `${Math.round((part / whole) * 1000) / 10}%` : "0%");
const duration = (s) => (s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`);

const Page = ({ children }) => (
  <div className="container page">
    <PageHeader title="API monitor" subtitle="Live calls, errors and response times for every API route on the server." />
    {children}
  </div>
);

function Timeline({ series }) {
  const [hover, setHover] = useState(null);
  const peak = Math.max(...series.map((p) => p.requests));
  const max = Math.max(4, Math.ceil(peak / 4) * 4);
  const W = 600, H = 160, step = W / (series.length - 1);
  const y = (v) => H - (v / max) * H;
  const pts = (key) => series.map((p, i) => `${(i * step).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");
  const point = hover != null ? series[hover] : null;
  return (
    <div className="mon-plot">
      <span className="mon-plot__unit" aria-hidden="true">Requests / s</span>
      <div className="mon-plot__y" aria-hidden="true">
        {[max, max * 0.75, max / 2, max / 4, 0].map((v) => <span key={v}>{Math.round(v * 10) / 10}</span>)}
      </div>
      <div className="mon-plot__area"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setHover(Math.max(0, Math.min(series.length - 1, Math.round(((e.clientX - r.left) / r.width) * (series.length - 1)))));
        }}
        onMouseLeave={() => setHover(null)}>
        <svg className="mon-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
          aria-label={`Requests per second over the last minute: peak ${peak}, now ${series[series.length - 1].requests}`}>
          {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} className="mon-chart__grid" />)}
          <polygon points={`0,${H} ${pts("requests")} ${W},${H}`} className="mon-chart__area" />
          <polyline points={pts("requests")} className="mon-chart__ok" />
          <polyline points={pts("errors")} className="mon-chart__err" />
          {point ? <line x1={hover * step} x2={hover * step} y1="0" y2={H} className="mon-chart__cursor" /> : null}
        </svg>
        {point ? (
          <div className="mon-tip" style={{ left: `${(hover / (series.length - 1)) * 100}%` }}>
            <strong>{new Date(point.t).toLocaleTimeString()}</strong>
            <span>{point.requests} request{point.requests === 1 ? "" : "s"}</span>
            <span className={point.errors ? "mon--bad" : "subtle"}>{point.errors} error{point.errors === 1 ? "" : "s"}</span>
          </div>
        ) : null}
        <div className="mon-plot__x" aria-hidden="true"><span>60 s ago</span><span>45 s</span><span>30 s</span><span>15 s</span><span>now</span></div>
      </div>
    </div>
  );
}

export default function AdminMonitor() {
  usePageTitle("API monitor");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState(false);
  const [every, setEvery] = useState(savedInterval);
  const [filter, setFilter] = useState("");
  const [watch, setWatch] = useState("");
  useEffect(() => {
    if (paused) return undefined;
    let alive = true;
    const tick = () =>
      monitorApi.metrics().then((d) => alive && (setData(d), setError("")), (e) => alive && setError(errorMessage(e)));
    tick();
    const id = setInterval(tick, every * 1000);
    return () => { alive = false; clearInterval(id); };
  }, [paused, every]);
  const rows = useMemo(
    () => (data?.endpoints || []).filter((e) => e.endpoint.toLowerCase().includes(filter.toLowerCase())),
    [data, filter]
  );
  if (!data) return <Page><p className="subtle">{error || "Loading live API metrics…"}</p></Page>;
  const picked = data.endpoints.find((e) => e.endpoint === watch);
  const series = picked ? picked.series : data.series;
  const minute = series.reduce((m, p) => ({ requests: m.requests + p.requests, errors: m.errors + p.errors }), { requests: 0, errors: 0 });
  const t = picked
    ? { requests: picked.count, ok: picked.ok, clientErrors: picked.clientErrors, serverErrors: picked.serverErrors,
        rateLimited: picked.rateLimited, perSecond: Math.round((minute.requests / 60) * 10) / 10 }
    : data.totals;
  const scope = picked ? "calls to this API" : "all calls";
  return (
    <Page>
      <div className="mon">
        <div className="mon__bar">
          <span className={`mon__live ${paused ? "" : "is-on"}`} role="status">
            <span className="mon__live-dot" aria-hidden="true" />
            {paused ? "Paused" : "Live"}
          </span>
          <label className="mon__every">
            Refresh every
            <select
              className="select mon__every-select"
              value={every}
              onChange={(e) => {
                const v = Number(e.target.value);
                setEvery(v);
                try { localStorage.setItem(STORE_KEY, String(v)); } catch {  }
              }}
            >
              {INTERVALS.map((s) => <option key={s} value={s}>{s} s</option>)}
            </select>
          </label>
          <span className="subtle">Since server start {duration(data.uptimeS)} ago{error ? ` · last refresh failed: ${error}` : ""}</span>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setPaused((p) => !p)}>{paused ? "Resume" : "Pause"}</button>
        </div>
        <section className="mon__pick" aria-label="Show API">
          <label className="mon__pick-label" htmlFor="mon-watch">Show API</label>
          <select id="mon-watch" className="select mon__pick-select" value={watch} onChange={(e) => setWatch(e.target.value)}>
            <option value="">All APIs ({data.endpoints.length})</option>
            {data.endpoints.map((e) => <option key={e.endpoint} value={e.endpoint}>{e.endpoint} · {formatCount(e.count)} calls</option>)}
          </select>
          {picked ? (
            <p className="mon__pick-info">
              Avg <strong>{picked.avgMs} ms</strong> · slow calls (p95) <strong>{picked.p95Ms} ms</strong> · slowest <strong>{picked.maxMs} ms</strong> ·
              last result <span className={`mon__status s${String(picked.lastStatus)[0]}`}>{picked.lastStatus}</span>
              <button type="button" className="link mon__pick-clear" onClick={() => setWatch("")}>Show all APIs</button>
            </p>
          ) : (
            <p className="mon__pick-info subtle">Pick one API to see only its numbers and traffic below, or click a row in the table.</p>
          )}
        </section>
        <section className="mon__kpis" aria-label="Totals">
          <Stat variant="card" label={picked ? "Calls" : "Total API calls"} value={formatCount(t.requests)} hint={`about ${t.perSecond} per second right now`} />
          <Stat variant="card" label="Succeeded" value={formatCount(t.ok)} hint={`${pct(t.ok, t.requests)} of ${scope}`} />
          <Stat variant="card" label="Bad requests (4xx)" value={formatCount(t.clientErrors)} hint={`${pct(t.clientErrors, t.requests)} · ${formatCount(t.rateLimited)} blocked by rate limit`} />
          <Stat variant="card" label="Server errors (5xx)" value={formatCount(t.serverErrors)} hint={`${pct(t.serverErrors, t.requests)} of ${scope}`} />
        </section>
        <section className="card mon__panel">
          <h2 className="mon__title">Traffic in the last 60 seconds{picked ? <> · <code>{picked.endpoint}</code></> : null}</h2>
          <p className="mon__desc">
            How many {picked ? "calls to this API" : "API requests"} hit the server each second. Each point is one second; the right edge is now.
            In total {formatCount(minute.requests)} requests, {formatCount(minute.errors)} of them failed.
          </p>
          <p className="mon-legend"><span className="mon-key mon-key--ok">Requests per second</span><span className="mon-key mon-key--err">Failed requests per second</span><span className="subtle">Hover the chart for exact numbers.</span></p>
          <Timeline series={series} />
        </section>
        <section className="card mon__panel">
          <div className="mon__head">
            <div>
              <h2 className="mon__title">Endpoints ({rows.length})</h2>
              <p className="mon__desc">Every API route since the server started, busiest first. Hover a column title for what it means.</p>
            </div>
            <input className="input mon__filter" placeholder="Filter, e.g. /v1/app or POST" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter endpoints" />
          </div>
          <div className="mon__table-wrap">
            <table className="mon__table">
              <thead>
                <tr>
                  <th scope="col">Endpoint</th>
                  <th scope="col" title="Total calls to this endpoint">Calls</th>
                  <th scope="col" title="Answered successfully (2xx/3xx)">Succeeded</th>
                  <th scope="col" title="Rejected because of the request: not logged in, bad input, not found, too many requests (4xx)">Bad requests</th>
                  <th scope="col" title="Failed because of a bug or outage on the server (5xx)">Server errors</th>
                  <th scope="col" title="Share of calls that did not succeed">Failure %</th>
                  <th scope="col" title="Average time to answer">Avg time</th>
                  <th scope="col" title="95% of calls were faster than this (p95)">Slow calls</th>
                  <th scope="col" title="Slowest single call">Slowest</th>
                  <th scope="col" title="Status code of the most recent call">Last result</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.endpoint} className={`mon__row ${e.endpoint === watch ? "is-picked" : ""}`} onClick={() => setWatch(e.endpoint === watch ? "" : e.endpoint)} title="Show only this API above">
                    <th scope="row"><code>{e.endpoint}</code></th>
                    <td className="tabular">{formatCount(e.count)}</td>
                    <td className="tabular">{formatCount(e.ok)}</td>
                    <td className={`tabular ${e.clientErrors ? "mon--warn" : ""}`}>{formatCount(e.clientErrors)}</td>
                    <td className={`tabular ${e.serverErrors ? "mon--bad" : ""}`}>{formatCount(e.serverErrors)}</td>
                    <td className={`tabular ${e.errorRate >= 10 ? "mon--bad" : ""}`}>{e.errorRate}%</td>
                    <td className="tabular">{e.avgMs} ms</td>
                    <td className={`tabular ${e.p95Ms >= 1000 ? "mon--warn" : ""}`}>{e.p95Ms} ms</td>
                    <td className="tabular">{e.maxMs} ms</td>
                    <td className="tabular"><span className={`mon__status s${String(e.lastStatus)[0]}`}>{e.lastStatus}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Page>
  );
}
