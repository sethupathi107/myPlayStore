import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Activity, Code, Compass, CornerDownLeft, Heart, History, LayoutGrid, Library, Link2, LogOut, Search, ShieldCheck, Sparkles, Upload, UserRound } from "lucide-react";
import { Modal } from "../../components/Modal";
import { AppIcon } from "../../components/AppIcon";
import { CategoryGlyph } from "../../components/CategoryGlyph";
import { useAuth } from "../../context/AuthContext";
import { useMotion } from "../../context/MotionContext";
import { useToast } from "../../context/ToastContext";
import { matchApps, resetCatalog, useCatalog } from "../../lib/catalog";
import { useLibrary } from "../../lib/library";
import { pluralize } from "../../lib/format";
import { Highlight, useRecentSearches } from "./searchKit";
import "./search.css";

const OPEN_EVENT = "hommer:command-palette";

export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const PAGES = [
  { id: "discover", label: "Discover", to: "/", Icon: Compass, words: "home discover featured editors picks" },
  { id: "categories", label: "Categories", to: "/categories", Icon: LayoutGrid, words: "categories browse" },
  { id: "search", label: "Search", to: "/search", Icon: Search, words: "search find all apps" },
  { id: "library", label: "Library", to: "/library", Icon: Library, words: "library downloads downloaded wishlist" },
  { id: "wishlist", label: "Wishlist", to: "/library?tab=wishlist", Icon: Heart, words: "wishlist saved favorites" },
  { id: "recent", label: "Recently viewed", to: "/library?tab=recent", Icon: History, words: "recent history viewed" },
  { id: "developer", label: "Your apps", to: "/developer", Icon: Code, words: "developer console my apps published" },
  { id: "account", label: "Account", to: "/account", Icon: UserRound, words: "account settings password profile preferences" },
  { id: "admin", label: "Admin", to: "/admin", Icon: ShieldCheck, words: "admin dashboard exports kpi", admin: true },
  { id: "monitor", label: "API monitor", to: "/monitor", Icon: Activity, words: "api monitor metrics traffic errors live endpoints", admin: true },
];

const matches = (q, text) => q.split(/\s+/).every((word) => text.toLowerCase().includes(word));
const appItem = (prefix) => (app) => ({ key: prefix + app.id, label: app.name, hint: app.categoryName, visual: <AppIcon app={app} size={28} />, to: `/apps/${app.id}`, app });
const pageItem = (page) => ({ key: page.id, label: page.label, hint: "Page", Icon: page.Icon, to: page.to });
const actionItem = (action) => ({ key: action.id, label: action.label, hint: "Action", Icon: action.Icon, run: action.run });
const searchItem = (q, recent) => ({
  key: recent ? `s:${q}` : "search",
  search: q,
  text: recent ? q : `Search for “${q}”`,
  hint: recent ? "Recent search" : "All results",
  Icon: recent ? History : Search,
  accent: !recent,
});

export function CommandPalette() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin, logout } = useAuth();
  const { motion, setMotion } = useMotion();
  const toast = useToast();
  const { apps, categories } = useCatalog();
  const { recent: viewed } = useLibrary();
  const { recent: searches, add: addRecent } = useRecentSearches();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();
  useEffect(() => {
    function onKey(event) {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);
  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);
  const actions = useMemo(
    () => [
      { id: "publish", label: "Publish an app", Icon: Upload, words: "publish upload new app apk", run: () => navigate("/publish") },
      {
        id: "copy",
        label: "Copy link to this page",
        Icon: Link2,
        words: "copy share link url",
        run: async () => {
          try {
            await navigator.clipboard.writeText(window.location.href);
            toast("Link copied", { tone: "success" });
          } catch {
            toast("Couldn't copy the link", { tone: "error" });
          }
        },
      },
      {
        id: "motion",
        label: motion === "reduce" ? "Turn animations back on" : "Reduce motion",
        Icon: Sparkles,
        words: "motion animation reduce accessibility preferences",
        run: () => {
          const next = motion === "reduce" ? "system" : "reduce";
          setMotion(next);
          toast(next === "reduce" ? "Reduced motion is on" : "Animations follow your system setting");
        },
      },
      {
        id: "signout",
        label: "Sign out",
        Icon: LogOut,
        words: "sign out log out logout exit",
        run: async () => {
          await logout();
          resetCatalog();
          navigate("/login", { replace: true });
          toast("You've been signed out");
        },
      },
    ],
    [motion, setMotion, navigate, toast, logout]
  );
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = [];
    const add = (label, list, toItem) => list.length && result.push({ label, items: list.map(toItem) });
    const pages = PAGES.filter((page) => !page.admin || isAdmin);
    if (!q) {
      add("Recently viewed", viewed.slice(0, 3), appItem("v:"));
      add("Recent searches", searches.slice(0, 3), (text) => searchItem(text, true));
      add("Go to", pages, pageItem);
      add("Actions", actions, actionItem);
      return result;
    }
    add("Apps", matchApps(apps, q, 6), appItem(""));
    add("Categories", categories.filter((c) => matches(q, c.name)).slice(0, 4), (c) => ({
      key: c.id,
      label: c.name,
      hint: pluralize(c.appCount, "app"),
      visual: <CategoryGlyph name={c.name} size={28} />,
      to: `/category/${c.id}`,
    }));
    add("Pages", pages.filter((page) => matches(q, `${page.label} ${page.words}`)), pageItem);
    add("Actions", actions.filter((action) => matches(q, `${action.label} ${action.words}`)), actionItem);
    add("Search", [query.trim()], (text) => searchItem(text, false));
    return result;
  }, [query, apps, categories, isAdmin, viewed, searches, actions]);
  const flat = groups.flatMap((group) => group.items);
  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);
  function run(item) {
    if (!item) return;
    setOpen(false);
    if (item.run) item.run();
    else if (item.search !== undefined) {
      addRecent(item.search);
      navigate(`/search?q=${encodeURIComponent(item.search)}`);
    } else {
      if (query.trim() && item.app) addRecent(query.trim());
      if (`${location.pathname}${location.search}` !== item.to) navigate(item.to);
    }
  }
  function onKeyDown(event) {
    const count = flat.length;
    if (!count) return;
    const { key, ctrlKey } = event;
    const mod = ctrlKey || event.metaKey;
    const move = (to) => {
      event.preventDefault();
      setActive(to);
    };
    if (key === "ArrowDown" || (ctrlKey && key === "n")) move((i) => (i + 1) % count);
    else if (key === "ArrowUp" || (ctrlKey && key === "p")) move((i) => (i - 1 + count) % count);
    else if (key === "PageDown" || key === "PageUp") move(Math.max(0, Math.min(count - 1, active + (key === "PageDown" ? 5 : -5))));
    else if (mod && key === "Home") move(0);
    else if (mod && key === "End") move(count - 1);
    else if (key === "Enter") {
      event.preventDefault();
      run(flat[active]);
    }
  }
  return (
    <Modal open={open} onClose={() => setOpen(false)} hideClose size="md" className="palette" initialFocusRef={inputRef} labelledBy={`${listId}-label`}>
      <div className="palette__field">
        <Search size={18} aria-hidden="true" className="palette__icon" />
        <span id={`${listId}-label`} className="visually-hidden">Quick actions</span>
        <input
          ref={inputRef}
          className="palette__input"
          placeholder="Search apps, categories, pages and actions…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={flat.length ? `${listId}-${active}` : undefined}
          aria-label="Quick actions"
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck="false"
        />
        <button type="button" className="palette__esc" onClick={() => setOpen(false)} aria-label="Close quick actions">esc</button>
      </div>
      <div className="palette__list" ref={listRef} role="listbox" id={listId} aria-label="Results" tabIndex={-1}>
        {groups.map((group, g) => (
          <div key={group.label} role="group" aria-labelledby={`${listId}-g${g}`} className="palette__group">
            <p className="palette__group-label" id={`${listId}-g${g}`}>{group.label}</p>
            {group.items.map((item) => {
              const i = flat.indexOf(item);
              return (
                <div
                  key={item.key}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  className={`palette__option ${i === active ? "is-active" : ""}`}
                  onMouseMove={() => active !== i && setActive(i)}
                  onClick={() => run(item)}
                >
                  {item.visual || (
                    <span className={`palette__glyph ${item.accent ? "is-accent" : ""}`} aria-hidden="true">
                      <item.Icon size={15} />
                    </span>
                  )}
                  <span className="palette__text truncate">{item.text ?? <Highlight text={item.label} query={query.trim()} />}</span>
                  {item.hint ? <span className="palette__hint truncate">{item.hint}</span> : null}
                  <CornerDownLeft size={15} aria-hidden="true" className="palette__enter" />
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="palette__foot" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
        <span><kbd>↵</kbd> open</span>
        <span><kbd>PgUp</kbd><kbd>PgDn</kbd> jump</span>
        <span className="palette__foot-end"><kbd>esc</kbd> close</span>
      </div>
    </Modal>
  );
}
