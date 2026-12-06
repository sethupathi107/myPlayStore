import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Compass, Download, Heart, History, LayoutGrid, Search, X } from "lucide-react";
import { AppCard, AppCardSkeleton, Button, EmptyState, IconButton, LoadingRegion, PageHeader, SectionHeader, StarCount, Tabs, WishlistButton } from "../components";
import { useToast } from "../context/ToastContext";
import { useCatalog } from "../lib/catalog";
import { useLibrary } from "../lib/library";
import { formatCompact, formatRelative, pluralize } from "../lib/format";
import { usePageTitle } from "../lib/hooks";
import { ClearHistoryButton } from "../features/library/ClearHistoryButton";
import "../features/library/library.css";

const TABS = [
  {
    id: "downloads",
    list: "installed",
    label: "Downloads",
    icon: Download,
    verb: "Got",
    summary: "downloaded through hommer",
    empty: "No downloads yet",
    body: "Apps you get from hommer land here, so you can jump back to their latest release in one tap.",
  },
  {
    id: "wishlist",
    list: "wishlist",
    label: "Wishlist",
    icon: Heart,
    verb: "Saved",
    summary: "saved for later",
    empty: "Your wishlist is empty",
    body: "Tap the heart on any app to save it for later. Saved apps wait for you here.",
  },
  {
    id: "recent",
    list: "recent",
    label: (
      <>
        <span className="lib-tab-long">Recently viewed</span>
        <span className="lib-tab-short">Recent</span>
      </>
    ),
    icon: History,
    verb: "Viewed",
    summary: "viewed recently",
    empty: "No recently viewed apps",
    body: "Apps you open show up here, newest first, so you can find your way back.",
  },
];

export default function Library() {
  usePageTitle("Library");
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get("tab")) || TABS[0];
  const library = useLibrary();
  const { appsById, loading, error } = useCatalog();
  const toast = useToast();
  const items = library[tab.list].map((entry) => {
    const live = appsById.get(entry.id);
    return { entry, app: live ? { ...entry, ...live } : entry, gone: !live && !loading && !error };
  });
  function remove(app) {
    if (tab.id === "downloads") {
      library.removeInstalled(app.id);
      toast(`${app.name} removed from your downloads`);
    } else library.removeRecent(app.id);
  }
  return (
    <div className="container page lib">
      <PageHeader title="Your library" subtitle="Apps you’ve downloaded, saved for later and looked at recently. Kept on this device for your account." />
      <div className="lib-body">
        <Tabs
          label="Library sections"
          idPrefix="lib"
          className="lib-tabs"
          value={tab.id}
          onChange={(id) => setParams({ tab: id }, { replace: true })}
          tabs={TABS.map(({ id, list, label, icon }) => ({ id, label, icon, count: library[list].length }))}
        />
        <div role="tabpanel" id={`lib-panel-${tab.id}`} aria-labelledby={`lib-tab-${tab.id}`} className="lib-panel">
          {items.length === 0 ? (
            <LibraryEmpty tab={tab} />
          ) : (
            <>
              <div className="lib-toolbar">
                <p className="lib-toolbar__count">{`${pluralize(items.length, "app")} ${tab.summary}`}</p>
                {tab.id === "recent" ? <ClearHistoryButton /> : null}
              </div>
              {tab.id === "recent" ? (
                groupByDay(items).map((group) => (
                  <section key={group.label} className="lib-group" aria-label={group.label}>
                    <h2 className="lib-group__title">{group.label}</h2>
                    <ItemList items={group.items} tab={tab} onRemove={remove} />
                  </section>
                ))
              ) : (
                <ItemList items={items} tab={tab} onRemove={remove} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ItemList({ items, tab, onRemove }) {
  return (
    <ul role="list" className="lib-list">
      {items.map(({ entry, app, gone }) => {
        const stars = formatCompact(app.githubStars);
        return (
          <li key={entry.id} className={`lib-item ${gone ? "is-gone" : ""}`}>
            <AppCard
              app={app}
              showInstall={!gone}
              subtitle={gone ? "No longer available on hommer" : undefined}
              meta={
                <>
                  <span>{tab.verb} {formatRelative(entry.at)}</span>
                  {app.categoryName ? <span className="lib-item__cat">{app.categoryName}</span> : null}
                  {stars ? <StarCount value={stars} /> : null}
                </>
              }
            />
            <div className="lib-item__extra">
              {tab.id === "wishlist" ? (
                <WishlistButton app={app} size="sm" />
              ) : (
                <IconButton
                  icon={X}
                  size="sm"
                  label={`Remove ${app.name} from ${tab.id === "downloads" ? "Downloads" : "history"}`}
                  onClick={() => onRemove(app)}
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function groupByDay(items) {
  const today = new Date().setHours(0, 0, 0, 0);
  const groups = [];
  for (const item of items) {
    const days = Math.round((today - new Date(item.entry.at).setHours(0, 0, 0, 0)) / 86_400_000);
    const label = days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? "Earlier this week" : "Earlier";
    if (groups.at(-1)?.label === label) groups.at(-1).items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}

function LibraryEmpty({ tab }) {
  const recent = tab.id === "recent";
  return (
    <div className="lib-empty">
      <EmptyState
        icon={tab.icon}
        title={tab.empty}
        action={
          <>
            <Button variant="primary" icon={Compass} to="/">Discover apps</Button>
            <Button variant="secondary" icon={recent ? Search : LayoutGrid} to={recent ? "/search" : "/categories"}>
              {recent ? "Search" : "Browse categories"}
            </Button>
          </>
        }
      >
        {tab.body}
      </EmptyState>
      {recent ? null : <Suggestions />}
    </div>
  );
}

function Suggestions() {
  const { apps, loading, error } = useCatalog();
  const { isInstalled, isWishlisted } = useLibrary();
  const picks = useMemo(
    () => apps.filter((app) => !isInstalled(app.id) && !isWishlisted(app.id)).sort((a, b) => (b.githubStars || 0) - (a.githubStars || 0)).slice(0, 6),
    [apps, isInstalled, isWishlisted]
  );
  if (error || (!loading && !picks.length)) return null;
  return (
    <section aria-labelledby="lib-suggest-title">
      <SectionHeader
        id="lib-suggest-title"
        title="Popular on GitHub"
        subtitle="Well-loved open-source apps to start with"
        action={{ label: "See all", to: "/search?sort=stars" }}
      />
      {loading ? (
        <LoadingRegion label="Loading suggestions" className="grid-rows lib-suggest">
          {Array.from({ length: 6 }, (_, i) => <AppCardSkeleton key={i} />)}
        </LoadingRegion>
      ) : (
        <ul role="list" className="grid-rows lib-suggest">
          {picks.map((app) => <li key={app.id}><AppCard app={app} /></li>)}
        </ul>
      )}
    </section>
  );
}
