import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, LayoutGrid, Search as SearchIcon } from "lucide-react";
import { AppIcon, CategoryGlyph, EmptyState, ErrorState, LoadingRegion, PageHeader, Skeleton } from "../components";
import { useCatalog } from "../lib/catalog";
import { useMediaQuery, usePageTitle } from "../lib/hooks";
import { pluralize } from "../lib/format";
import "../features/search/search.css";

const PREVIEW = 4;
const chevron = <ChevronRight size={18} className="cat-card__chevron" aria-hidden="true" />;

export default function Categories() {
  usePageTitle("Categories");
  const { apps, categories, loading, error, reload } = useCatalog();
  const phone = useMediaQuery("(max-width: 599.98px)");
  const iconSize = phone ? 28 : 36;
  const topApps = useMemo(() => {
    const byCategory = new Map();
    for (const app of [...apps].sort((a, b) => (b.githubStars ?? -1) - (a.githubStars ?? -1))) {
      const list = byCategory.get(app.categoryId) || [];
      if (list.length < PREVIEW) byCategory.set(app.categoryId, [...list, app]);
    }
    return byCategory;
  }, [apps]);
  const text = (name, count) => (
    <span className="cat-card__text">
      <h2 className="cat-card__name">{name}</h2>
      <span className="cat-card__count">{count}</span>
    </span>
  );
  return (
    <div className="container page">
      <PageHeader
        title="Categories"
        subtitle={loading ? "Every category in the store." : `${pluralize(categories.length, "category", "categories")} · ${pluralize(apps.length, "app")}`}
      />
      {error && !categories.length ? (
        <ErrorState error={error} title="Couldn't load categories" onRetry={reload} />
      ) : loading ? (
        <LoadingRegion label="Loading categories" className="cats-grid">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="cat-card" aria-hidden="true">
              <Skeleton width={48} height={48} radius="md" className="cat-card__glyph" />
              <span className="cat-card__text">
                <Skeleton width="55%" height={18} />
                <Skeleton width="30%" height={12} />
              </span>
              <span className="cat-card__icons">
                {Array.from({ length: phone ? 3 : PREVIEW }, (_, j) => <Skeleton key={j} width={iconSize} height={iconSize} radius="icon" />)}
              </span>
            </div>
          ))}
        </LoadingRegion>
      ) : categories.length ? (
        <ul className="cats-grid" role="list">
          {categories.map((category) => {
            const top = topApps.get(category.id) || [];
            const more = category.appCount - top.length;
            return (
              <li key={category.id}>
                <Link to={`/category/${category.id}`} className="cat-card">
                  <CategoryGlyph name={category.name} size={48} className="cat-card__glyph" />
                  {chevron}
                  {text(category.name, category.appCount ? pluralize(category.appCount, "app") : "No apps yet")}
                  {top.length ? (
                    <span className="cat-card__icons" aria-hidden="true">
                      {top.map((app) => <AppIcon key={app.id} app={app} size={iconSize} />)}
                      {more > 0 ? <span className="cat-card__more">+{more}</span> : null}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
          <li>
            <Link to="/search" className="cat-card cat-card--all">
              <span className="cat-card__all-glyph" aria-hidden="true"><SearchIcon size={22} /></span>
              {chevron}
              {text("All apps", pluralize(apps.length, "app"))}
              <span className="cat-card__icons">Search, filter and sort the whole store</span>
            </Link>
          </li>
        </ul>
      ) : (
        <EmptyState icon={LayoutGrid} title="No categories yet">
          Categories appear here once an admin creates them.
        </EmptyState>
      )}
    </div>
  );
}
