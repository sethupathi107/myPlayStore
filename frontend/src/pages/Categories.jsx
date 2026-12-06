import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, LayoutGrid, Search as SearchIcon } from "lucide-react";
import { AppIcon, CategoryGlyph, EmptyState, ErrorState, LoadingRegion, PageHeader, Skeleton } from "../components";
import { useCatalog } from "../lib/catalog";
import { useMediaQuery, usePageTitle } from "../lib/hooks";
import { pluralize } from "../lib/format";
import "../features/search/search.css";

const PREVIEW = 4;
const chevron = <ChevronRight size={18} className="cat-row__chevron" aria-hidden="true" />;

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
    <span className="cat-row__text">
      <h2 className="cat-row__name">{name}</h2>
      <span className="cat-row__count">{count}</span>
    </span>
  );
  return (
    <div className="container page cats-page">
      <PageHeader
        title="Categories"
        subtitle={loading ? "Every category in the store." : `${pluralize(categories.length, "category", "categories")} · ${pluralize(apps.length, "app")}`}
      />
      {error && !categories.length ? (
        <ErrorState error={error} title="Couldn't load categories" onRetry={reload} />
      ) : loading ? (
        <LoadingRegion label="Loading categories" className="cats-list">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="cat-row" aria-hidden="true">
              <Skeleton width={36} height={36} radius="sm" />
              <span className="cat-row__text">
                <Skeleton width="45%" height={18} />
                <Skeleton width="20%" height={12} />
              </span>
              <span className="cat-row__icons">
                {Array.from({ length: phone ? 3 : PREVIEW }, (_, j) => <Skeleton key={j} width={iconSize} height={iconSize} radius="icon" />)}
              </span>
              <span />
            </div>
          ))}
        </LoadingRegion>
      ) : categories.length ? (
        <ul className="cats-list" role="list">
          {categories.map((category) => {
            const top = topApps.get(category.id) || [];
            const more = category.appCount - top.length;
            return (
              <li key={category.id}>
                <Link to={`/category/${category.id}`} className="cat-row">
                  <CategoryGlyph name={category.name} size={36} className="cat-row__glyph" />
                  {text(category.name, category.appCount ? pluralize(category.appCount, "app") : "No apps yet")}
                  <span className="cat-row__icons" aria-hidden="true">
                    {top.map((app) => <AppIcon key={app.id} app={app} size={iconSize} />)}
                    {more > 0 ? <span className="cat-row__more tabular">+{more}</span> : null}
                  </span>
                  {chevron}
                </Link>
              </li>
            );
          })}
          <li>
            <Link to="/search" className="cat-row cat-row--all">
              <SearchIcon size={18} strokeWidth={1.9} className="cat-row__glyph" aria-hidden="true" />
              {text("All apps", pluralize(apps.length, "app"))}
              <span className="cat-row__icons">Search, filter and sort the whole store</span>
              {chevron}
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
