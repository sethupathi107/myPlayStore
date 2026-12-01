import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, PackagePlus, PenLine, Plus, Trash2, TriangleAlert } from "lucide-react";
import { appsApi } from "../api";
import { AppIcon, Button, ConfirmDialog, EmptyState, ErrorState, LoadingRegion, PageHeader, Skeleton, Stat } from "../components";
import { useToast } from "../context/ToastContext";
import { invalidateCatalog, useCatalog } from "../lib/catalog";
import { formatCount, formatRelative, pluralize } from "../lib/format";
import { usePageTitle } from "../lib/hooks";
import { useAsync } from "../features/admin/useAsync";
import { PUBLISH_STEPS } from "../features/developer/steps";
import "../features/developer/developer.css";

const updatedAt = (app) => app.updatedAt || app.createdAt;

async function fetchMyApps() {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const data = await appsApi.list(page, 100, { mine: true });
    rows.push(...(data.results || []));
    if (rows.length >= (data.total || 0) || !data.results?.length) break;
  }
  const full = await Promise.all(rows.map((row) => appsApi.getById(row.id).catch(() => null)));
  return rows
    .map((row, i) => ({ ...row, downloads: full[i] ? Number(full[i].downloads) || 0 : null }))
    .sort((a, b) => new Date(updatedAt(b)) - new Date(updatedAt(a)));
}

export default function Developer() {
  usePageTitle("Your apps");
  const toast = useToast();
  const { categoriesById } = useCatalog();
  const mine = useAsync(fetchMyApps, []);
  const [removed, setRemoved] = useState(() => new Set());
  const [target, setTarget] = useState(null);
  const apps = (mine.data || []).filter((app) => !removed.has(app.id));
  const installs = apps.reduce((sum, app) => sum + (app.downloads || 0), 0);
  const top = apps.reduce((best, app) => ((app.downloads || 0) > (best?.downloads || 0) ? app : best), null);
  async function handleDelete() {
    await appsApi.remove(target.id);
    setRemoved((prev) => new Set(prev).add(target.id));
    invalidateCatalog();
    toast(`${target.name} was deleted`, { tone: "success" });
    setTarget(null);
  }
  return (
    <div className="container page dev-console">
      <PageHeader eyebrow="Developer console" title="Your apps" subtitle="Publish your Android apps on hommer and keep their listings up to date."
        actions={apps.length ? <Button variant="primary" icon={Plus} to="/publish">Publish an app</Button> : null} />
      {mine.error ? (
        <ErrorState title="Couldn't load your apps" error={mine.error} onRetry={mine.reload} />
      ) : !mine.data ? (
        <LoadingRegion label="Loading your apps" className="dev-list">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="dev-app">
              <div className="dev-app__main">
                <Skeleton width={64} height={64} radius="icon" />
                <div className="dev-app__body"><Skeleton width="45%" height={16} /><Skeleton width="70%" height={12} /></div>
              </div>
              <div className="dev-app__foot"><Skeleton width={120} height={12} /></div>
            </div>
          ))}
        </LoadingRegion>
      ) : apps.length === 0 ? (
        <section className="dev-empty" aria-labelledby="dev-empty-title">
          <EmptyState icon={PackagePlus} title={<span id="dev-empty-title">You haven't published any apps yet</span>}
            action={<Button variant="primary" size="lg" icon={Plus} to="/publish">Publish your first app</Button>}>
            Link your GitHub repository and add a listing, an icon and screenshots. It appears in the store as soon as you submit it.
          </EmptyState>
          <ol className="dev-howto" role="list" aria-label="How publishing works">
            {PUBLISH_STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="dev-howto__step">
                <span className="dev-howto__num tabular">{i + 1}</span>
                <Icon size={20} aria-hidden="true" className="dev-howto__icon" />
                <h3 className="dev-howto__title">{title}</h3>
                <p className="dev-howto__text">{text}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <>
          <section className="dev-stats" aria-label="Summary">
            <Stat variant="card" label="Published apps" value={formatCount(apps.length)} />
            <Stat variant="card" label="Downloads via hommer" value={formatCount(installs)} hint="All your apps, all time" />
            {top ? <Stat variant="card" label="Most downloaded" value={top.name} hint={pluralize(top.downloads, "download")} className="dev-stats__top" /> : null}
          </section>
          <section aria-labelledby="dev-list-title">
            <h2 id="dev-list-title" className="visually-hidden">Published apps</h2>
            <ul className="dev-list" role="list">
              {apps.map((app) => (
                <DevAppCard key={app.id} app={{ ...app, categoryName: categoriesById.get(app.categoryId)?.name }} onDelete={() => setTarget(app)} />
              ))}
            </ul>
          </section>
        </>
      )}
      <ConfirmDialog
        open={!!target}
        title={target ? `Delete ${target.name}?` : ""}
        message="This removes the listing, its icon, screenshots and reviews from hommer for everyone. Your GitHub repository isn't touched. This can't be undone."
        tone="danger"
        confirmLabel="Delete app"
        onConfirm={handleDelete}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}

function DevAppCard({ app, onDelete }) {
  const updated = formatRelative(updatedAt(app));
  const todo = [!app.iconImageId && "Add an icon", !app.description?.trim() && "Add a description"].filter(Boolean);
  return (
    <li className="dev-app">
      <div className="dev-app__main">
        <AppIcon app={app} size={64} />
        <div className="dev-app__body">
          <h3 className="dev-app__name"><Link to={`/apps/${app.id}`} className="dev-app__link">{app.name}</Link></h3>
          <p className="dev-app__meta dot-sep">
            {app.categoryName ? <span>{app.categoryName}</span> : null}
            {updated ? <span>Updated {updated}</span> : null}
          </p>
          <p className="dev-app__installs">
            {app.downloads == null ? (
              <span className="subtle">Download count unavailable</span>
            ) : (
              <>
                <strong className="tabular">{formatCount(app.downloads)}</strong> {app.downloads === 1 ? "download" : "downloads"} via hommer
              </>
            )}
          </p>
        </div>
      </div>
      {todo.length ? (
        <p className="dev-app__todo">
          <TriangleAlert size={14} aria-hidden="true" />
          {todo.join(" · ")} to complete the listing.
        </p>
      ) : null}
      <div className="dev-app__foot">
        <Button size="sm" variant="ghost" icon={ExternalLink} to={`/apps/${app.id}`} aria-label={`View ${app.name}`}>View</Button>
        <Button size="sm" icon={PenLine} to={`/apps/${app.id}/edit`} aria-label={`Edit ${app.name}`}>Edit</Button>
        <Button size="sm" variant="ghost" icon={Trash2} onClick={onDelete} className="dev-app__delete" aria-label={`Delete ${app.name}`}>Delete</Button>
      </div>
    </li>
  );
}
