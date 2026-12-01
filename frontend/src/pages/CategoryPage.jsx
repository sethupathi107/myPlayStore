import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight, LayoutGrid, List, PackageOpen, Search as SearchIcon, Shapes, Upload } from "lucide-react";
import { AppCard, AppCardSkeleton, Button, CategoryGlyph, Chip, EmptyState, ErrorState, LoadingRegion, Skeleton, StarCount } from "../components";
import { useCatalog } from "../lib/catalog";
import { readJSON, useMediaQuery, usePageTitle, writeJSON } from "../lib/hooks";
import { formatCompact, formatRelative, pluralize } from "../lib/format";
import { SORTS, readSort, searchApps } from "../features/search/searchKit";
import "../features/search/search.css";

const VIEW_KEY = "hommer:search:category-view";
const VIEWS = [
  ["grid", LayoutGrid, "Grid view"],
  ["list", List, "List view"],
];

export default function CategoryPage() {
  const { id } = useParams();
  const { apps, categories, categoriesById, loading, error, reload } = useCatalog();
  const [params, setParams] = useSearchParams();
  const requested = readSort(params.get("sort"), "stars");
  const sort = requested === "relevance" ? "stars" : requested;
  const [view, setView] = useState(() => (readJSON(VIEW_KEY, "grid") === "list" ? "list" : "grid"));
  const category = categoriesById.get(id);
  const phone = useMediaQuery("(max-width: 599.98px)");
  usePageTitle(category?.name || "Category");
  const list = useMemo(() => searchApps(apps.filter((app) => app.categoryId === id), "", sort), [apps, id, sort]);
  const others = categories.filter((c) => c.id !== id && c.appCount > 0);
  if (error && !categories.length) {
    return (
      <div className="container page">
        <ErrorState error={error} title="Couldn't load this category" onRetry={reload} />
      </div>
    );
  }
  if (loading) {
    return (
      <LoadingRegion label="Loading category" className="container page catpage">
        <div className="catpage-hero">
          <Skeleton width={72} height={72} radius="lg" />
          <div className="stack" style={{ "--stack-gap": "10px", flex: 1 }}>
            <Skeleton width={120} height={12} />
            <Skeleton width="40%" height={34} radius="md" />
            <Skeleton width={90} height={14} />
          </div>
        </div>
        <div className="grid-cards catpage-grid">
          {Array.from({ length: 10 }, (_, i) => <AppCardSkeleton key={i} variant="tile" />)}
        </div>
      </LoadingRegion>
    );
  }
  if (!category) {
    return (
      <div className="container page">
        <EmptyState icon={Shapes} title="Category not found" action={<Button variant="primary" icon={LayoutGrid} to="/categories">All categories</Button>}>
          It may have been removed or renamed.
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="container page catpage">
      <header className="catpage-hero">
        <CategoryGlyph name={category.name} size={phone ? 56 : 72} className="catpage-hero__glyph" />
        <div className="catpage-hero__text">
          <nav aria-label="Breadcrumb" className="catpage-crumbs">
            <Link to="/categories">Categories</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{category.name}</span>
          </nav>
          <h1 className="catpage-hero__title">{category.name}</h1>
          <p className="catpage-hero__sub">{pluralize(list.length, "app")}</p>
        </div>
        <Button icon={SearchIcon} to={`/search?category=${category.id}`}>Search in {category.name}</Button>
      </header>
      <section aria-labelledby="catpage-apps">
        <div className="search-toolbar">
          <h2 id="catpage-apps" className="search-toolbar__count">All {category.name} apps</h2>
          <div className="catpage-controls">
            <label className="search-sort">
              <span className="search-sort__label">Sort</span>
              <select
                className="select search-sort__select"
                value={sort}
                onChange={(event) =>
                  setParams(
                    (prev) => {
                      const next = new URLSearchParams(prev);
                      next.set("sort", event.target.value);
                      return next;
                    },
                    { replace: true }
                  )
                }
              >
                {SORTS.filter((s) => s.id !== "relevance").map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </label>
            <div className="catpage-view" role="group" aria-label="Layout">
              {VIEWS.map(([value, Icon, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`catpage-view__btn ${view === value ? "is-active" : ""}`}
                  aria-pressed={view === value}
                  aria-label={label}
                  title={label}
                  onClick={() => {
                    setView(value);
                    writeJSON(VIEW_KEY, value);
                  }}
                >
                  <Icon size={17} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
        {!list.length ? (
          <EmptyState
            as="h3"
            icon={PackageOpen}
            title={`No apps in ${category.name} yet`}
            action={<Button variant="primary" icon={Upload} to="/publish">Publish an app</Button>}
          >
            Be the first to publish one here.
          </EmptyState>
        ) : view === "grid" ? (
          <div className="grid-cards catpage-grid">
            {list.map((app) => (
              <AppCard key={app.id} app={app} variant="tile" subtitle={app.developerName || app.summary || null} meta={<TileMeta app={app} sort={sort} />} />
            ))}
          </div>
        ) : (
          <div className="grid-rows catpage-list">
            {list.map((app) => <AppCard key={app.id} app={app} meta={<RowMeta app={app} />} />)}
          </div>
        )}
      </section>
      {others.length ? (
        <section aria-labelledby="catpage-more">
          <h2 id="catpage-more" className="catpage-more__title">More categories</h2>
          <div className="cluster">
            {others.map((c) => (
              <Chip key={c.id} to={`/category/${c.id}`} count={c.appCount}>{c.name}</Chip>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function TileMeta({ app, sort }) {
  const stars = formatCompact(app.githubStars);
  const updated = formatRelative(app.releasedAt);
  if (updated && (sort === "updated" || !stars)) return <span>Updated {updated}</span>;
  return stars ? <StarCount value={stars} /> : null;
}

function RowMeta({ app }) {
  const stars = formatCompact(app.githubStars);
  const updated = formatRelative(app.releasedAt);
  return (
    <>
      {stars ? <StarCount value={stars} /> : app.developerName ? <span>{app.developerName}</span> : null}
      {updated ? <span>Updated {updated}</span> : null}
    </>
  );
}
