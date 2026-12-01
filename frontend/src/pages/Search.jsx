import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, History, SearchX, Search as SearchIcon, X } from "lucide-react";
import { AppCard, AppCardSkeleton, Button, Chip, EmptyState, ErrorState, LoadingRegion, StarCount } from "../components";
import { useCatalog } from "../lib/catalog";
import { useDebounce, usePageTitle } from "../lib/hooks";
import { formatCompact, formatCount, formatRelative, pluralize } from "../lib/format";
import { SORTS, closestApps, readSort, searchApps, useRecentSearches } from "../features/search/searchKit";
import "../features/search/search.css";

const PAGE = 24;

export default function Search() {
  const { apps, categories, categoriesById, loading, error, reload } = useCatalog();
  const { recent, add: addRecent, remove: removeRecent, clear: clearRecent } = useRecentSearches();
  const [params, setParams] = useSearchParams();
  const urlQuery = params.get("q") || "";
  const categoryId = params.get("category") || "";
  const [text, setText] = useState(urlQuery);
  const query = useDebounce(text, 180).trim();
  const requested = readSort(params.get("sort"), "relevance");
  const sort = !query && requested === "relevance" ? "stars" : requested;
  const [shown, setShown] = useState(PAGE);
  const pushed = useRef(urlQuery);
  const inputRef = useRef(null);
  usePageTitle(urlQuery ? `“${urlQuery}”` : "Search");
  function setParam(patch) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
        return next;
      },
      { replace: true }
    );
  }
  const pushQuery = (q) => {
    pushed.current = q;
    setParam({ q });
  };
  useEffect(() => {
    if (urlQuery !== pushed.current) {
      pushed.current = urlQuery;
      setText(urlQuery);
    }
  }, [urlQuery]);
  useEffect(() => {
    if (query !== pushed.current.trim()) pushQuery(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);
  useEffect(() => setShown(PAGE), [query, categoryId, sort]);
  const matches = useMemo(() => searchApps(apps, query, sort), [apps, query, sort]);
  const results = categoryId ? matches.filter((app) => app.categoryId === categoryId) : matches;
  const category = categoriesById.get(categoryId);
  const chips = useMemo(() => {
    const counts = new Map();
    for (const app of matches) counts.set(app.categoryId, (counts.get(app.categoryId) || 0) + 1);
    return categories.map((c) => ({ ...c, hits: counts.get(c.id) || 0 })).filter((c) => !query || c.hits > 0 || c.id === categoryId);
  }, [matches, categories, query, categoryId]);
  function submit(event) {
    event.preventDefault();
    const q = text.trim();
    if (q) addRecent(q);
    if (q !== pushed.current) pushQuery(q);
    inputRef.current?.blur();
  }
  function runSearch(q) {
    setText(q);
    addRecent(q);
    pushQuery(q);
  }
  const countText = query
    ? `${pluralize(results.length, "result")} for “${query}”${category ? ` in ${category.name}` : ""}`
    : category
      ? `${pluralize(results.length, "app")} in ${category.name}`
      : `All ${pluralize(results.length, "app")}`;
  return (
    <div className="container page search-page">
      <section className="search-head" aria-labelledby="search-title">
        <div className="search-head__titles">
          <h1 id="search-title" className="search-head__title">Search</h1>
          <p className="search-head__sub">
            {loading
              ? "Every app in hommer, in one place."
              : `${pluralize(apps.length, "app")} across ${pluralize(categories.length, "category", "categories")}.`}
          </p>
        </div>
        <form className="search-box" role="search" onSubmit={submit}>
          <SearchIcon size={20} className="search-box__icon" aria-hidden="true" />
          <input
            ref={inputRef}
            id="search-page-input"
            type="search"
            className="search-box__input"
            placeholder="Search apps and developers"
            aria-label="Search apps"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && text) {
                event.preventDefault();
                setText("");
              }
            }}
            autoFocus={!urlQuery && !categoryId}
            autoComplete="off"
            spellCheck="false"
            enterKeyHint="search"
          />
          {text ? (
            <button
              type="button"
              className="search-box__clear"
              aria-label="Clear search"
              onClick={() => {
                setText("");
                inputRef.current?.focus();
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : null}
        </form>
        {!text && recent.length ? (
          <div className="search-recent" role="group" aria-label="Recent searches">
            <span className="search-recent__label"><History size={15} aria-hidden="true" />Recent</span>
            {recent.slice(0, 6).map((q) => (
              <span key={q} className="search-recent__item">
                <button type="button" className="search-recent__term" onClick={() => runSearch(q)}>{q}</button>
                <button type="button" className="search-recent__remove" aria-label={`Remove “${q}” from recent searches`} onClick={() => removeRecent(q)}>
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            ))}
            <button type="button" className="search-recent__clear" onClick={clearRecent}>Clear</button>
          </div>
        ) : null}
        {categories.length && (!query || matches.length) ? (
          <div className="search-chips" role="group" aria-label="Filter by category">
            <Chip selected={!categoryId} count={matches.length} onClick={() => setParam({ category: "" })}>All</Chip>
            {chips.map((c) => (
              <Chip key={c.id} selected={c.id === categoryId} count={c.hits} onClick={() => setParam({ category: c.id === categoryId ? "" : c.id })}>
                {c.name}
              </Chip>
            ))}
          </div>
        ) : null}
      </section>
      <section className="search-results" aria-labelledby="search-count">
        <div className="search-toolbar">
          <h2 id="search-count" className="search-toolbar__count" aria-live="polite">{loading ? "Loading apps…" : countText}</h2>
          <label className="search-sort">
            <span className="search-sort__label">Sort</span>
            <select
              className="select search-sort__select"
              value={sort}
              onChange={(event) => setParam({ sort: event.target.value })}
              aria-label={`Sort results, currently ${SORTS.find((s) => s.id === sort)?.label}`}
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id} disabled={s.id === "relevance" && !query}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>
        {error && !apps.length ? (
          <ErrorState error={error} title="Couldn't load the catalog" onRetry={reload} />
        ) : loading ? (
          <LoadingRegion label="Loading apps" className="grid-rows search-grid">
            {Array.from({ length: 8 }, (_, i) => <AppCardSkeleton key={i} />)}
          </LoadingRegion>
        ) : results.length ? (
          <>
            <div className="grid-rows search-grid">
              {results.slice(0, shown).map((app) => (
                <AppCard key={app.id} app={app} onNavigate={() => query && addRecent(query)} meta={<ResultMeta app={app} sort={sort} showCategory={!categoryId} />} />
              ))}
            </div>
            {results.length > shown ? (
              <div className="search-more">
                <Button onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, results.length - shown)} more</Button>
                <span className="subtle">Showing {formatCount(shown)} of {formatCount(results.length)}</span>
              </div>
            ) : null}
          </>
        ) : (
          <NoResults
            apps={apps}
            query={query}
            category={category}
            elsewhere={matches.length}
            categories={categories}
            onClearCategory={() => setParam({ category: "" })}
            onClearQuery={() => setText("")}
            onPick={runSearch}
          />
        )}
      </section>
    </div>
  );
}

function ResultMeta({ app, sort, showCategory }) {
  const stars = formatCompact(app.githubStars);
  const updated = sort === "updated" ? formatRelative(app.releasedAt) : null;
  const first = showCategory ? app.categoryName : app.developerName;
  return (
    <>
      {first ? <span>{first}</span> : null}
      {updated ? <span>Updated {updated}</span> : stars ? <StarCount value={stars} /> : null}
    </>
  );
}

function NoResults({ apps, query, category, elsewhere, categories, onClearCategory, onClearQuery, onPick }) {
  const close = useMemo(() => (query ? closestApps(apps, query) : []), [apps, query]);
  const popular = [...categories].sort((a, b) => b.appCount - a.appCount).slice(0, 6);
  if (category && elsewhere) {
    return (
      <EmptyState
        icon={SearchX}
        title={`Nothing in ${category.name}${query ? ` for “${query}”` : ""}`}
        action={
          <Button variant="primary" iconRight={ArrowRight} onClick={onClearCategory}>
            See {pluralize(elsewhere, "result")} in all categories
          </Button>
        }
      >
        Other categories have matches. Clear the filter to see them.
      </EmptyState>
    );
  }
  return (
    <div className="search-empty">
      <EmptyState
        icon={SearchX}
        title={query ? `No apps match “${query}”` : category ? `No apps in ${category.name} yet` : "No apps yet"}
        action={query ? <Button icon={X} onClick={onClearQuery}>Clear search</Button> : null}
      >
        {close.length ? (
          <>
            Did you mean{" "}
            {close.map((app, i) => (
              <span key={app.id}>
                {i ? (i === close.length - 1 ? " or " : ", ") : null}
                <button type="button" className="search-empty__suggest" onClick={() => onPick(app.name)}>{app.name}</button>
              </span>
            ))}
            ?
          </>
        ) : query ? (
          "Check the spelling, try a shorter word, or search by developer or category."
        ) : (
          "Check back soon."
        )}
      </EmptyState>
      {popular.length ? (
        <div className="search-empty__block">
          <h3 className="search-empty__heading">Browse popular categories</h3>
          <div className="cluster">
            {popular.map((c) => (
              <Chip key={c.id} to={`/category/${c.id}`} count={c.appCount}>{c.name}</Chip>
            ))}
            <Link to="/categories" className="link search-empty__all">All categories</Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
