import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, LayoutGrid, PackagePlus, Upload } from "lucide-react";
import { appsApi } from "../api";
import { AppCard, AppCardSkeleton, AppIcon, Button, CategoryGlyph, EmptyState, ErrorState } from "../components";
import { LoadingRegion, SectionHeader, Skeleton, SkeletonText } from "../components";
import { useCatalog } from "../lib/catalog";
import { formatRelative, pluralize } from "../lib/format";
import { usePageTitle } from "../lib/hooks";
import { useLibrary } from "../lib/library";
import { Shelf } from "../features/discover/Shelf";
import { PickCard, PickCardSkeleton, Spotlight, dayNumber } from "../features/discover/Spotlight";
import "../features/discover/discover.css";

const TILE = "clamp(128px, 34vw, 152px)";
const EDITORS_PICKS = ["NewPipe", "Organic Maps", "Aegis Authenticator", "AnkiDroid", "Breezy Weather", "Unciv", "StreetComplete", "Termux"];
const byStars = (a, b) => (b.githubStars || 0) - (a.githubStars || 0);
const time = (iso) => (iso ? new Date(iso).getTime() || 0 : 0);
const topIn = (apps, categoryId, limit) => apps.filter((app) => app.categoryId === categoryId).sort(byStars).slice(0, limit);

function becauseYouViewed(recent, apps, appsById) {
  const seed = recent.map((entry) => appsById.get(entry.id)).find(Boolean);
  if (!seed) return null;
  const others = apps.filter((app) => app.id !== seed.id);
  const sameDev = seed.developerName ? others.filter((app) => app.developerName === seed.developerName).sort(byStars) : [];
  const list = [...new Set([...sameDev, ...others.filter((app) => app.categoryId === seed.categoryId).sort(byStars)])].slice(0, 12);
  return list.length ? { seed, list, hasDeveloper: sameDev.length > 0 } : null;
}

export default function Discover() {
  usePageTitle("Discover");
  const { apps, categories, appsById, loading, error, reload } = useCatalog();
  const { recent } = useLibrary();
  const trending = useTrending(appsById);
  const view = useMemo(() => {
    const byName = new Map(apps.map((app) => [app.name.trim().toLowerCase(), app]));
    const picks = EDITORS_PICKS.map((name) => byName.get(name.toLowerCase())).filter(Boolean);
    const popular = apps.filter((app) => app.githubStars > 0).sort(byStars).slice(0, 9);
    const stocked = categories.filter((c) => c.appCount > 0);
    const full = categories.filter((c) => c.appCount >= 4);
    const start = dayNumber() % full.length;
    return {
      picks,
      spotlight: picks.length ? picks : popular.slice(0, 5),
      popular,
      updated: apps.filter((app) => time(app.releasedAt) > 0).sort((a, b) => time(b.releasedAt) - time(a.releasedAt)).slice(0, 12),
      stocked,
      categoryTops: stocked.map((category) => ({ category, apps: topIn(apps, category.id, 3) })),
      shelves: full
        .slice(0, 2)
        .map((_, i) => full[(start + i * Math.ceil(full.length / 2)) % full.length])
        .map((category) => ({ category, apps: topIn(apps, category.id, 12) })),
    };
  }, [apps, categories]);
  const because = useMemo(() => becauseYouViewed(recent, apps, appsById), [recent, apps, appsById]);
  if (loading) return <DiscoverSkeleton />;
  const [firstShelf, secondShelf] = view.shelves;
  return (
    <div className="container page discover">
      <h1 className="visually-hidden">Discover</h1>
      {error && !apps.length ? (
        <ErrorState title="Couldn't load the store" error={error} onRetry={reload} />
      ) : !apps.length ? (
        <EmptyState
          icon={PackagePlus}
          title="The shelves are empty"
          action={
            <Button variant="primary" icon={Upload} to="/publish">Publish an app</Button>
          }
        >
          No apps have been published yet. Be the first to put an open-source app in front of people.
        </EmptyState>
      ) : (
        <>
          <div className="discover-top">
            {view.spotlight.length ? <Spotlight apps={view.spotlight} label={view.picks.length ? "Editors' pick" : "Spotlight"} /> : null}
            {view.stocked.length ? (
              <nav className="discover-cats" aria-label="Categories">
                {view.stocked.map((category) => (
                  <Link key={category.id} to={`/category/${category.id}`} className="discover-cat">
                    <CategoryGlyph name={category.name} size={28} />
                    <span className="discover-cat__name">{category.name}</span>
                    <span className="discover-cat__count tabular">
                      {category.appCount}
                      <span className="visually-hidden"> {category.appCount === 1 ? "app" : "apps"}</span>
                    </span>
                  </Link>
                ))}
                <Link to="/categories" className="discover-cat discover-cat--all">
                  <LayoutGrid size={16} aria-hidden="true" />
                  <span className="discover-cat__name">All categories</span>
                </Link>
              </nav>
            ) : null}
          </div>
          {view.picks.length ? (
            <Shelf id="discover-picks" title="Editors' picks" subtitle="Open-source apps we'd put on any phone" itemWidth="min(300px, 78vw)">
              {view.picks.map((app) => <PickCard key={app.id} app={app} />)}
            </Shelf>
          ) : null}
          {because ? (
            <Shelf
              id="discover-because"
              className="discover-shelf--icons"
              title={`Because you viewed ${because.seed.name}`}
              subtitle={
                because.hasDeveloper
                  ? `More from ${because.seed.developerName} and more in ${because.seed.categoryName || "this category"}`
                  : `More in ${because.seed.categoryName || "the same category"}`
              }
              itemWidth={TILE}
            >
              {because.list.map((app) => (
                <AppCard
                  key={app.id}
                  app={app}
                  variant="tile"
                  subtitle={app.categoryId === because.seed.categoryId ? app.developerName || null : undefined}
                />
              ))}
            </Shelf>
          ) : null}
          {view.popular.length ? (
            <section aria-labelledby="discover-popular">
              <SectionHeader
                id="discover-popular"
                title="Popular on GitHub"
                subtitle="Ranked by stars on each project's GitHub repository"
                action={{ label: "See all", to: "/search?sort=stars" }}
              />
              <div className="discover-ranked">
                {view.popular.map((app, i) => <AppCard key={app.id} app={app} variant="row" rank={i + 1} />)}
              </div>
            </section>
          ) : null}
          <Trending {...trending} />
          {view.updated.length ? (
            <section aria-labelledby="discover-updated">
              <SectionHeader id="discover-updated" title="Recently updated" subtitle="The latest upstream releases" action={{ label: "See all", to: "/search?sort=updated" }} />
              <ul className="discover-updates" role="list">
                {view.updated.map((app) => <UpdatedRow key={app.id} app={app} />)}
              </ul>
            </section>
          ) : null}
          {firstShelf ? <CategoryShelf {...firstShelf} /> : null}
          {view.categoryTops.length ? (
            <Shelf
              id="discover-categories"
              title="Top in every category"
              subtitle="The most-starred apps in each category"
              action={{ label: "See all", to: "/categories" }}
              itemWidth="min(300px, 80vw)"
              className="discover-shelf--cats"
            >
              {view.categoryTops.map(({ category, apps: top }) => (
                <div key={category.id} className="discover-catcard">
                  <Link to={`/category/${category.id}`} className="discover-catcard__head">
                    <CategoryGlyph name={category.name} size={40} />
                    <span className="discover-catcard__titles">
                      <span className="discover-catcard__name">{category.name}</span>
                      <span className="discover-catcard__count">{pluralize(category.appCount, "app")}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden="true" className="discover-catcard__chev" />
                  </Link>
                  <div className="discover-catcard__list">
                    {top.map((app) => (
                      <AppCard key={app.id} app={app} variant="compact" subtitle={app.summary || app.developerName || null} />
                    ))}
                  </div>
                </div>
              ))}
            </Shelf>
          ) : null}
          {secondShelf ? <CategoryShelf {...secondShelf} /> : null}
        </>
      )}
    </div>
  );
}

function CategoryShelf({ category, apps }) {
  return (
    <Shelf
      id={`discover-cat-${category.id}`}
      title={
        <span className="discover-cattitle">
          <CategoryGlyph name={category.name} size={24} />
          {category.name}
        </span>
      }
      subtitle={`${pluralize(category.appCount, "app")}, most-starred first`}
      action={{ label: "See all", to: `/category/${category.id}` }}
      itemWidth={TILE}
      className="discover-shelf--icons"
    >
      {apps.map((app) => <AppCard key={app.id} app={app} variant="tile" subtitle={app.developerName || null} />)}
    </Shelf>
  );
}

function Trending({ list, weekly }) {
  if (!list.length) return null;
  const subtitle = weekly ? "Most downloaded through hommer this week" : "Most downloaded through hommer";
  const installs = (app) => (
    <span className="discover-installs">
      {pluralize(app.downloads, "download")}
      {weekly ? " this week" : ""}
    </span>
  );
  return (
    <section aria-labelledby="discover-trending">
      <SectionHeader id="discover-trending" title="Trending in hommer" subtitle={subtitle} />
      <div className="discover-ranked">
        {list.map((app, i) => (
          <AppCard
            key={app.id}
            app={app}
            variant="row"
            rank={i + 1}
            meta={
              <>
                {installs(app)}
                {app.categoryName ? <span>{app.categoryName}</span> : null}
              </>
            }
          />
        ))}
      </div>
    </section>
  );
}

function UpdatedRow({ app }) {
  const version = app.version ? String(app.version).replace(/^v?(?=\d)/i, "v") : null;
  return (
    <li className="discover-update">
      <AppIcon app={app} size={40} />
      <span className="discover-update__main">
        <Link to={`/apps/${app.id}`} className="discover-update__name">{app.name}</Link>
        {app.categoryName ? <span className="discover-update__cat">{app.categoryName}</span> : null}
      </span>
      <span className="discover-update__ver mono" title={version || undefined}>{version}</span>
      <span className="discover-update__when">Updated {formatRelative(app.releasedAt)}</span>
    </li>
  );
}

function useTrending(appsById) {
  const [state, setState] = useState({ list: [], weekly: true });
  useEffect(() => {
    let alive = true;
    Promise.allSettled([appsApi.trending(7, 9), appsApi.hot(9)]).then(([week, all]) => {
      const installed = (result) => (result.status === "fulfilled" ? (result.value?.results || []).filter((app) => app.downloads > 0) : []);
      const weekly = installed(week);
      if (alive) setState(weekly.length ? { list: weekly, weekly: true } : { list: installed(all), weekly: false });
    });
    return () => {
      alive = false;
    };
  }, []);
  const list = state.list.filter((app) => appsById.has(app.id)).map((app) => ({ ...appsById.get(app.id), downloads: app.downloads }));
  return { list, weekly: state.weekly };
}

function DiscoverSkeleton() {
  const header = (width) => (
    <div className="section-header">
      <div className="section-header__text">
        <Skeleton width={width} height={22} radius="md" />
      </div>
    </div>
  );
  return (
    <LoadingRegion label="Loading Discover" className="container page discover">
      <div className="discover-top">
        <div className="discover-spot is-skeleton">
          <div className="discover-spot__body">
            <div className="discover-spot__id">
              <Skeleton width={72} height={72} radius="icon" />
              <div className="discover-spot__titles">
                <Skeleton width={240} height={32} radius="sm" style={{ maxWidth: "100%" }} />
                <Skeleton width={120} height={14} />
              </div>
            </div>
            <SkeletonText lines={2} />
            <Skeleton width={280} height={14} style={{ maxWidth: "100%" }} />
            <div className="discover-spot__cta">
              <Skeleton width={148} height={48} radius="md" />
              <Skeleton width={120} height={48} radius="md" />
            </div>
          </div>
          <div className="discover-spot__shots">
            {[0, 1, 2].map((i) => <span key={i} className="phone-shot discover-spot__shot" />)}
          </div>
        </div>
        <div className="discover-cats">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} width={132} height={40} radius="pill" />)}
        </div>
      </div>
      <section>
        {header(180)}
        <div className="rail" style={{ "--rail-item": "min(300px, 78vw)" }}>
          {Array.from({ length: 5 }, (_, i) => <PickCardSkeleton key={i} />)}
        </div>
      </section>
      <section>
        {header(200)}
        <div className="discover-ranked">
          {Array.from({ length: 9 }, (_, i) => <AppCardSkeleton key={i} variant="row" />)}
        </div>
      </section>
    </LoadingRegion>
  );
}
