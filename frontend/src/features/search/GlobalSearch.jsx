import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, History, Search, X } from "lucide-react";
import { AppIcon } from "../../components/AppIcon";
import { StarCount } from "../../components/AppCard";
import { CategoryGlyph } from "../../components/CategoryGlyph";
import { Spinner } from "../../components/Spinner";
import { matchApps, useCatalog } from "../../lib/catalog";
import { useDebounce } from "../../lib/hooks";
import { formatCompact, pluralize } from "../../lib/format";
import { Highlight, useRecentSearches } from "./searchKit";
import "./search.css";

const categoryItems = (list, n) => list.slice(0, n).map((category) => ({ type: "category", key: category.id, category }));

export function GlobalSearch() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { apps, categories, loading } = useCatalog();
  const { recent, add: addRecent, clear: clearRecent } = useRecentSearches();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const q = useDebounce(query, 90).trim();
  const inputRef = useRef(null);
  const listId = useId();
  useEffect(() => {
    setQuery(pathname === "/search" ? new URLSearchParams(search).get("q") || "" : "");
    setOpen(false);
  }, [pathname, search]);
  useEffect(() => {
    function onKey(event) {
      const { target: el } = event;
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(el?.tagName) || el?.isContentEditable) return;
      const target = [document.getElementById("search-page-input"), inputRef.current].find((node) => node?.offsetParent);
      if (!target) return;
      event.preventDefault();
      target.focus();
      target.select();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [groups, total] = useMemo(() => {
    const all = q ? matchApps(apps, q, Infinity) : [];
    const list = q
      ? [
          { id: "apps", label: "Apps", items: all.slice(0, 6).map((app) => ({ type: "app", key: app.id, app })) },
          { id: "categories", label: "Categories", items: categoryItems(categories.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), 3) },
          { id: "search", items: [{ type: "search", key: "search", q }] },
        ]
      : [
          { id: "recent", label: "Recent searches", items: recent.slice(0, 5).map((text) => ({ type: "recent", key: `r:${text}`, q: text })) },
          { id: "categories", label: "Browse categories", items: categoryItems([...categories].sort((a, b) => b.appCount - a.appCount), recent.length ? 4 : 6) },
        ];
    return [list.filter((group) => group.items.length), all.length];
  }, [q, apps, categories, recent]);
  const items = groups.flatMap((group) => group.items);
  useEffect(() => setActive(-1), [q]);
  function go(item) {
    setOpen(false);
    inputRef.current?.blur();
    if (!item || item.type === "search" || item.type === "recent") {
      const text = (item?.q ?? query).trim();
      if (text) addRecent(text);
      navigate(text ? `/search?q=${encodeURIComponent(text)}` : "/search");
      return;
    }
    if (q) addRecent(q);
    navigate(item.app ? `/apps/${item.app.id}` : `/category/${item.category.id}`);
  }
  function onKeyDown(event) {
    const { key } = event;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActive((index) => {
        const next = index + (key === "ArrowDown" ? 1 : -1);
        return next < -1 ? items.length - 1 : next >= items.length ? -1 : next;
      });
    } else if (key === "Enter") {
      event.preventDefault();
      go(open && active >= 0 ? items[active] : null);
    } else if (key === "Escape") {
      event.preventDefault();
      if (open) setOpen(false);
      else setQuery("");
    } else if (key === "Tab") setOpen(false);
  }
  const showPanel = open && (items.length > 0 || (loading && q));
  const optionId = (index) => `${listId}-opt-${index}`;
  const keep = (event) => event.preventDefault();
  return (
    <div className="gsearch" role="search">
      <div className="gsearch__field">
        <Search size={17} className="gsearch__icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          className="gsearch__input"
          placeholder="Search apps, developers, categories"
          aria-label="Search hommer"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && active >= 0 ? optionId(active) : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          spellCheck="false"
        />
        {query ? (
          <button
            type="button"
            className="gsearch__clear"
            aria-label="Clear search"
            onMouseDown={keep}
            onClick={() => {
              setQuery("");
              setOpen(true);
              inputRef.current?.focus();
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        ) : (
          <kbd className="gsearch__kbd" aria-hidden="true">/</kbd>
        )}
      </div>
      {showPanel ? (
        <div className="popover glass popover--start gsearch__panel" onMouseDown={keep}>
          {loading && q ? (
            <p className="gsearch__status" role="status">
              <Spinner size={14} /> Loading the catalog…
            </p>
          ) : null}
          <div id={listId} role="listbox" aria-label="Search suggestions">
            {groups.map((group) => (
              <div key={group.id} role="group" aria-labelledby={group.label ? `${listId}-${group.id}` : undefined} className="gsearch__group">
                {group.label ? (
                  <div className="gsearch__heading">
                    <span id={`${listId}-${group.id}`}>{group.label}</span>
                    {group.id === "recent" ? (
                      <button type="button" className="gsearch__heading-action" tabIndex={-1} onClick={clearRecent}>Clear</button>
                    ) : null}
                  </div>
                ) : null}
                {group.items.map((item) => {
                  const i = items.indexOf(item);
                  return (
                    <div
                      key={item.key}
                      id={optionId(i)}
                      role="option"
                      aria-selected={i === active}
                      className={`gsearch__option ${i === active ? "is-active" : ""} ${item.type === "search" ? "is-search" : ""}`}
                      onMouseMove={() => active !== i && setActive(i)}
                      onClick={() => go(item)}
                    >
                      <Suggestion item={item} q={q} total={total} />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {!q && items.length ? (
            <p className="gsearch__foot" aria-hidden="true">
              <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
              <span><kbd>↵</kbd> open</span>
              <span><kbd>esc</kbd> close</span>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Suggestion({ item: { type, app, category, q: text }, q, total }) {
  const body = (title, sub, subClass = "gsearch__sub") => (
    <span className="gsearch__text">
      <span className="gsearch__title truncate">{title}</span>
      {sub === undefined ? null : <span className={subClass}>{sub}</span>}
    </span>
  );
  if (app) {
    const stars = formatCompact(app.githubStars);
    return (
      <>
        <AppIcon app={app} size={34} />
        {body(<Highlight text={app.name} query={q} />, [app.developerName, app.categoryName].filter(Boolean).join(" · "), "gsearch__sub truncate")}
        {stars ? <StarCount value={stars} short className="gsearch__stars" /> : null}
      </>
    );
  }
  if (category) {
    return (
      <>
        <CategoryGlyph name={category.name} size={34} />
        {body(<Highlight text={category.name} query={q} />, pluralize(category.appCount, "app"))}
      </>
    );
  }
  const recent = type === "recent";
  return (
    <>
      <span className={`gsearch__search-icon${recent ? " is-muted" : ""}`} aria-hidden="true">
        {recent ? <History size={16} /> : <Search size={16} />}
      </span>
      {recent
        ? body(text)
        : body(total ? `See all ${pluralize(total, "result")} for “${text}”` : `Search for “${text}”`, total ? undefined : "No matching apps yet. See suggestions on the search page.")}
      <ArrowRight size={16} aria-hidden="true" className="gsearch__go" />
    </>
  );
}
