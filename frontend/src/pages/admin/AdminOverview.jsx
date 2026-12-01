import { useState } from "react";
import { Activity, ArrowRight, ChartColumn } from "lucide-react";
import { adminApi } from "../../api";
import { Button, EmptyState, ErrorState, LoadingRegion, Skeleton, Stat } from "../../components";
import { useCatalog } from "../../lib/catalog";
import { daysSince, formatCount, formatRelative, pluralize } from "../../lib/format";
import { usePageTitle } from "../../lib/hooks";
import { useAsync } from "../../features/admin/useAsync";
import { RangePicker, shortDate } from "../../features/admin/RangePicker";
import { CategoryBars, DailyBars, PanelTitles } from "../../features/admin/charts";

const UUID = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
const logMessage = (text, names) =>
  String(text || "").split(UUID).map((part, i) => i % 2 ? (
    <span key={i} className={names.get(part) ? "admin-log__name" : "admin-log__id"} title={part}>{names.get(part) || `…${part.slice(-5)}`}</span>
  ) : part);

function logTime(iso) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}

export default function AdminOverview() {
  usePageTitle("Admin · Overview");
  const { apps, appsById } = useCatalog();
  const [range, setRange] = useState({ range: "7d" });
  const activity = useAsync(() => adminApi.activity(), []);
  const history = useAsync(() => adminApi.downloadsHistory(range), [range.range, range.from, range.to]);
  const installsByCategory = useAsync(() => adminApi.downloadsByCategory(), []);
  const appsByCategory = useAsync(() => adminApi.appsByCategory(), []);
  const logs = useAsync(() => adminApi.logs(100), []);
  const a = activity.data;
  const newAccounts = a?.users?.filter((u) => daysSince(u.createdAt) <= 7).length ?? 0;
  const uploaded = apps.filter((app) => app.applicationURL && app.applicationURL !== "external").length;
  const recentLogs = (logs.data || []).filter((log) => !/^Executing \(/.test(log.message || "")).slice(0, 14);
  const names = new Map([
    ...[...appsById.values()].map((app) => [app.id, app.name]),
    ...(a?.users || []).filter((u) => u.email).map((u) => [u.id, u.email]),
  ]);
  return (
    <div className="admin-body">
      <section aria-label="Key figures">
        {activity.error ? (
          <ErrorState size="sm" title="Couldn't load store figures" error={activity.error} onRetry={activity.reload} />
        ) : !a ? (
          <LoadingRegion label="Loading store figures" className="admin-kpis">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="stat stat--card"><Skeleton width="50%" height={13} /><Skeleton width="40%" height={30} /></div>
            ))}
          </LoadingRegion>
        ) : (
          <div className="admin-kpis">
            <Stat variant="card" label="Downloads via hommer" value={formatCount(a.totalDownloads)} hint="All time" />
            <Stat variant="card" label="Accounts" value={formatCount(a.totalUsers)}
              hint={newAccounts ? `${formatCount(newAccounts)} joined in the last 7 days` : null} />
            <Stat variant="card" label="Apps in the store" value={formatCount(a.totalApps)}
              hint={uploaded ? `${pluralize(uploaded, "app")} published by developers` : null} />
            <Stat variant="card" label="Categories" value={appsByCategory.data ? formatCount(appsByCategory.data.categories.length) : null} />
          </div>
        )}
      </section>
      <section className="card admin-panel" aria-labelledby="admin-days-title">
        <div className="admin-panel__head">
          <PanelTitles id="admin-days-title" title="Downloads per day">
            {history.data ? (
              <p className="admin-panel__sub">
                <span className="tabular">{pluralize(history.data.totalDownloads, "download")}</span> ·{" "}
                {shortDate(history.data.from)} – {shortDate(history.data.to, true)}
              </p>
            ) : null}
          </PanelTitles>
          <RangePicker value={range} onChange={setRange} label="Downloads per day range" />
        </div>
        {history.error ? (
          <ErrorState size="sm" title="Couldn't load downloads" error={history.error} onRetry={history.reload} />
        ) : !history.data ? (
          <LoadingRegion label="Loading downloads per day"><Skeleton height={248} radius="md" /></LoadingRegion>
        ) : (
          <div className={history.loading ? "admin-stale" : ""} aria-busy={history.loading || undefined}>
            {history.data.totalDownloads === 0 ? (
              <EmptyState size="sm" as="h3" icon={ChartColumn} title="No downloads in this range">
                Downloads show up here as soon as someone gets an app.
              </EmptyState>
            ) : (
              <DailyBars points={history.data.data} />
            )}
          </div>
        )}
      </section>
      <div className="admin-split">
        <CategoryPanel id="admin-installs-cat" title="Downloads by category" state={installsByCategory}
          total={installsByCategory.data?.totalDownloads} unit="download" showZero />
        <CategoryPanel id="admin-apps-cat" title="Apps by category" state={appsByCategory} total={appsByCategory.data?.totalApps} unit="app" />
      </div>
      <section className="card admin-panel" aria-labelledby="admin-log-title">
        <div className="admin-panel__head">
          <PanelTitles id="admin-log-title" title="Recent activity"><p className="admin-panel__sub">The latest entries in the server log.</p></PanelTitles>
          <Button size="sm" iconRight={ArrowRight} to="/admin/exports">Exports</Button>
        </div>
        {logs.error ? (
          <ErrorState size="sm" title="Couldn't load the activity log" error={logs.error} onRetry={logs.reload} />
        ) : !logs.data ? (
          <LoadingRegion label="Loading activity">
            <div className="admin-log">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="admin-log__row"><Skeleton width={72} height={12} /><Skeleton width={`${50 + ((i * 13) % 40)}%`} height={12} /></div>
              ))}
            </div>
          </LoadingRegion>
        ) : recentLogs.length === 0 ? (
          <EmptyState size="sm" as="h3" icon={Activity} title="No activity yet" />
        ) : (
          <ol className="admin-log" role="list">
            {recentLogs.map((log) => (
              <li key={log.id} className="admin-log__row">
                <time className="admin-log__time subtle tabular" dateTime={log.createdAt} title={formatRelative(log.createdAt)}>{logTime(log.createdAt)}</time>
                <span className="admin-log__msg">{logMessage(log.message, names)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function CategoryPanel({ id, title, state, total, unit, showZero = false }) {
  return (
    <section className="card admin-panel" aria-labelledby={id}>
      <PanelTitles id={id} title={title}>
        {total != null ? (
          <p className="admin-panel__sub tabular">
            {pluralize(total, unit)} across {pluralize(state.data.categories.filter((c) => c.count > 0).length, "category", "categories")}
          </p>
        ) : null}
      </PanelTitles>
      {state.error ? (
        <ErrorState size="sm" title={`Couldn't load ${title.toLowerCase()}`} error={state.error} onRetry={state.reload} />
      ) : !state.data ? (
        <LoadingRegion label={`Loading ${title.toLowerCase()}`}>
          <div className="admin-cats__list">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} height={20} width={`${92 - i * 14}%`} />)}</div>
        </LoadingRegion>
      ) : total === 0 ? (
        <EmptyState size="sm" as="h3" icon={ChartColumn} title={`No ${unit}s yet`} />
      ) : (
        <CategoryBars rows={state.data.categories} unit={unit} showZero={showZero} />
      )}
    </section>
  );
}
