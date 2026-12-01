import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Compass, PackageX, Search } from "lucide-react";
import { appsApi } from "../api";
import { Button, EmptyState, ErrorState, LoadingRegion, Skeleton } from "../components";
import { useCatalog } from "../lib/catalog";
import { useLibrary } from "../lib/library";
import { usePageTitle } from "../lib/hooks";
import { Reviews } from "../features/detail/Reviews";
import { Breadcrumbs, Hero, HeroSkeleton } from "../features/detail/Hero";
import { Gallery } from "../features/detail/Gallery";
import { About } from "../features/detail/About";
import { AppInfo, Attribution, Links, MoreFromDeveloper, MoreInCategory } from "../features/detail/Sections";
import "../features/detail/detail.css";

const byStars = (a, b) => (b.githubStars || 0) - (a.githubStars || 0) || a.name.localeCompare(b.name);

function useAppDetail(id, { appsById, categoriesById }) {
  const [state, setState] = useState({ id, app: null, error: null });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((prev) => (prev.id === id ? { ...prev, error: null } : { id, app: null, error: null }));
    appsApi.getById(id).then(
      (app) => alive && setState({ id, app, error: null }),
      (error) => alive && setState((prev) => ({ ...prev, id, error }))
    );
    return () => {
      alive = false;
    };
  }, [id, nonce]);
  const full = state.id === id ? state.app : null;
  const error = state.id === id ? state.error : null;
  const row = appsById.get(id);
  const notFound = [400, 404].includes(error?.response?.status);
  const app = useMemo(() => {
    if (!(full || row) || notFound) return null;
    const merged = { ...row, ...full };
    return { ...merged, categoryName: merged.categoryName || categoriesById.get(merged.categoryId)?.name || null };
  }, [full, row, notFound, categoriesById]);
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { app, notFound, error: app ? null : error, reload };
}

export default function AppDetail() {
  const { id } = useParams();
  const catalog = useCatalog();
  const { app, notFound, error, reload } = useAppDetail(id, catalog);
  const { recordView } = useLibrary();
  usePageTitle(app?.name || (notFound ? "App not found" : "App"));
  useEffect(() => {
    if (app?.id) recordView(app);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app?.id]);
  const related = useMemo(() => {
    if (!app) return null;
    const others = catalog.apps.filter((a) => a.id !== app.id);
    const dev = app.developerName?.trim().toLowerCase();
    const fromDev = dev ? others.filter((a) => a.developerName?.trim().toLowerCase() === dev).sort(byStars) : [];
    const inCategory = app.categoryId ? others.filter((a) => a.categoryId === app.categoryId && !fromDev.includes(a)).sort(byStars) : [];
    return { fromDev: fromDev.slice(0, 6), fromDevTotal: fromDev.length, inCategory: inCategory.slice(0, 12) };
  }, [catalog.apps, app]);
  if (notFound) {
    return (
      <div className="container page">
        <EmptyState
          icon={PackageX}
          title="This app isn't in hommer"
          action={
            <div className="cluster">
              <Button variant="primary" icon={Compass} to="/">Back to Discover</Button>
              <Button icon={Search} to="/search">Search apps</Button>
            </div>
          }
        >
          It may have been removed by its publisher, or the link is incomplete.
        </EmptyState>
      </div>
    );
  }
  if (!app) {
    return (
      <div className="container page detail">
        {error ? (
          <ErrorState error={error} title="Couldn't load this app" onRetry={reload} />
        ) : (
          <LoadingRegion label="Loading app" className="detail-top">
            <Skeleton width={180} height={12} />
            <HeroSkeleton />
            <div className="detail-gallery__rail rail" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} width={188} height={334} radius="phone" />)}
            </div>
          </LoadingRegion>
        )}
      </div>
    );
  }
  return (
    <div className="container page detail" key={app.id}>
      <div className="detail-top">
        <Breadcrumbs app={app} />
        <Hero app={app} devAnchor={related.fromDev.length ? "#more-from-developer" : null} onInstalled={reload} />
      </div>
      <Gallery app={app} />
      <div className="detail-columns">
        <div className="detail-columns__main">
          <About app={app} />
          <AppInfo app={app} />
        </div>
        <div className="detail-columns__aside">
          <Links app={app} />
          <Attribution app={app} />
        </div>
      </div>
      <Reviews app={app} />
      <MoreInCategory app={app} apps={related.inCategory} loading={catalog.loading} />
      <MoreFromDeveloper app={app} apps={related.fromDev} total={related.fromDevTotal} />
    </div>
  );
}
