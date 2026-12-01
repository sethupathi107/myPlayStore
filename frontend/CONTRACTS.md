# hommer — shared contracts (foundation)

Read `SPEC.md` first; it is binding. This file tells feature builders what already exists,
how to use it, and which files they may touch. **Foundation files are read-only for features.**
If you need a change in a foundation file, build it inside your own feature folder instead
(or compose existing pieces); do not edit shared files.

(The dev-only `/dev/kit` gallery was removed in the size rewrite; the table in §5 is the reference.)

---

## 1. File ownership

| Owner | Files |
|---|---|
| **Foundation** (read-only for everyone else) | `index.html`, `src/main.jsx`, `src/App.jsx`, `src/api.js`, `src/context/**`, `src/lib/**`, `src/components/**`, `src/shell/**`, `src/styles/**`, `src/pages/auth/**`, `src/pages/NotFound.jsx`, `src/pages/notfound.css` |
| **Discover builder** | `src/pages/Discover.jsx`, `src/features/discover/**` |
| **Detail builder** | `src/pages/AppDetail.jsx`, `src/features/detail/**` |
| **Search builder** | `src/pages/Search.jsx`, `src/pages/Categories.jsx`, `src/pages/CategoryPage.jsx`, `src/features/search/**` (incl. `GlobalSearch.jsx`, `CommandPalette.jsx`) |
| **Library builder** | `src/pages/Library.jsx`, `src/pages/Account.jsx`, `src/features/library/**`, `src/features/notifications/**` (incl. `NotificationsBell.jsx`) |
| **Developer builder** | `src/pages/Developer.jsx`, `src/pages/Publish.jsx`, `src/pages/admin/**`, `src/features/developer/**`, `src/features/admin/**` |

Rules
- Page files must keep `export default function <Name>()` — `App.jsx` lazy-loads them.
- Mount points the shell imports (keep these **named exports** and file paths):
  - `src/features/search/GlobalSearch.jsx` → `export function GlobalSearch()` (desktop top bar, no props)
  - `src/features/search/CommandPalette.jsx` → `export function CommandPalette()` and `export function openCommandPalette()` (used by the avatar menu)
  - `src/features/notifications/NotificationsBell.jsx` → `export function NotificationsBell()` (no props; must render its own trigger button + panel; use `<div className="popover-anchor">` + `<Popover>`)
- `src/pages/admin/AdminLayout.jsx` must render `<Outlet />` (nested routes: index → AdminOverview, `exports`, `categories`).
- `/publish` and `/apps/:id/edit` both render `Publish.jsx` (read `useParams().id` for edit mode).
- Never install packages. React 18, react-router-dom 6, axios, lucide-react only. Plain JS.
- Never use `localStorage` keys outside your feature's own `hommer:<feature>:…` prefix except through the APIs below.

## 2. Routes (App.jsx)

Auth (no shell): `/login`, `/signup`, `/forgot-password`, `/reset-password` (signed-in users are redirected away from login/signup).
Signed in (inside `Shell`): `/` Discover · `/categories` · `/category/:id` · `/search` · `/apps/:id` · `/apps/:id/edit` · `/library` · `/developer` · `/publish` · `/account` · `/admin` (+ `/admin/exports`, `/admin/categories`, admins only).
Anything else (incl. `/404`) → `NotFound` (inside the shell when signed in).
Logged-out access to a signed-in route redirects to `/login` and returns afterwards.

The shell already provides: sticky top bar, mobile bottom tabs (and the bottom padding so nothing is covered), footer with attribution, `<main id="main">`, skip link, scroll-to-top on navigation, a page error boundary and a Suspense skeleton. **Pages render only their content**, normally wrapped in:

```jsx
<div className="container page"> … sections … </div>
```

`.page` gives vertical padding and a 56px gap between direct children (sections).

## 3. CSS conventions

- Each feature imports **its own** stylesheet at the top of its page/feature component:
  `import "../features/<feature>/<feature>.css";` (file lives at `src/features/<feature>/<feature>.css`).
  Prefix every class with the feature name (`.discover-hero`, `.detail-gallery`, `.lib-tabs`, …) — CSS is global.
- Shared files (`src/styles/tokens.css`, `base.css`, `components.css`) are **read-only**. Use their tokens and classes; override locally with your own prefixed class if needed.
- Use tokens, never raw values where a token exists: colors `--bg --surface-1/2/3 --surface-hover --hairline --hairline-strong --text --text-2 --text-3 --accent --accent-hover --accent-soft --accent-line --accent-text --text-on-accent --danger --danger-soft --warning --star`; type `--font-display --font-body --font-mono --fs-2xs…--fs-3xl`; spacing `--space-1 (4px) … --space-10 (72px)`; radius `--radius-xs/sm/md/lg/xl/pill --radius-icon (22%) --radius-phone`; shadows `--shadow-1/2/3 --shadow-accent`; motion `--ease-out --ease-spring --dur-1/2/3/4` (all durations become 0 under reduced motion — use them for every transition/animation); layout `--content-max --gutter --topbar-h --tabbar-h`.
- **One accent** (`--accent`, mint) for CTAs/active states only. No rainbow pills. Category hues exist only inside `<CategoryGlyph>`.
- **No new `backdrop-filter`.** Glass is capped app-wide; it lives in `.glass` (top bar, bottom tabs, popovers, toasts, modal backdrop). Never blur behind lists.
- Breakpoints: desktop ≥ 960px (`@media (max-width: 959.98px)` = mobile shell). Must not overflow at 390px wide.
- Reduced motion: honor both `@media (prefers-reduced-motion: reduce)` and `:root[data-motion="reduce"]` (the Account preference). Using the `--dur-*` tokens handles both.
- Focus rings are global (`:focus-visible`); don't remove outlines.

Utility classes (base.css / components.css):
`container` (+ `container--narrow`), `page`, `stack` (`--stack-gap`), `cluster` (`--cluster-gap`), `grid-cards` (`--grid-min`, default 168px), `grid-rows` (`--grid-min`, default 340px), `rail` (horizontal snap scroller, full-bleed to the gutter; `--rail-item` width, `--rail-gap`; only use directly inside `.container`), `card`, `eyebrow`, `subtle`, `tabular`, `truncate`, `clamp-2`, `visually-hidden`, `link`, `dot-sep` (children separated by ·), `input` / `select` / `textarea`, `form-error` / `form-success`, `menu` / `menu__item` / `menu__sep`, `popover-anchor`, `tabs tabs--underline` + `tab is-active` (for NavLink tab bars), `kbd`.

## 4. Data & API

`src/api.js` (ported from the old app; token storage + refresh retry unchanged):
`authApi` (signup, signin, logout, logoutAll, forgotPassword, resetPassword, deleteAccount, changePassword), `appsApi` (list(page, limit, {categoryId, mine, excludeId}), hot(limit), trending(days, limit), getById(id), create(formData), update(formData), remove(id), download(id, {onProgress})), `imagesApi` (list, upload(appId, file, {isIcon}), remove(appId, imageId), getObjectUrl(appId, imageId)), `categoriesApi` (list, create, remove), `adminApi` (activity, logs, exportLogsCsv, downloadsHistory, appsByCategory, downloadsByCategory, requestDownloadsExport, getExportJob, downloadExportJob, downloadsExportSync), plus `errorMessage(err)`, `saveBlobAsFile(blob, name)`, `latestReleaseUrl(app)` (`<sourceUrl>/releases/latest` for GitHub repos, else null).
List endpoints return `{ total, page, limit, results }` (max limit 100). `/app/hot`, `/app/trending` return `{ results }` with `downloads`.

**`installApp(app, { onProgress })`** — the new install flow. Don't call it directly from UI; use `<InstallButton>` or `useInstall(app)`. Catalog apps: backend records the install, answers `{external:true,url}`, we `window.open(url, "_blank", "noopener")`. User-published apps: saves the APK blob.

### `useCatalog()` — `src/lib/catalog.js`
The whole store loaded once per session (all apps + all categories), shared by everyone.
```js
const { apps, categories, appsById, categoriesById, loading, error, reload } = useCatalog();
// apps: list rows + categoryName joined in (no `downloads`; no full description guarantees)
// categories: sorted by name, each with appCount
```
Also: `matchApps(apps, query, limit)` (client-side ranked match on name/summary/developer/category), `invalidateCatalog()` (call after create/update/delete of an app or category), `resetCatalog()`.
Use it for shelves, sorting by `githubStars`/`releasedAt`, category counts, "more from developer", notifications. Use `appsApi.getById` for the full record on the detail page (there is no server search call; search is client-side via `matchApps`).

### Images — `src/lib/useAppImages.js`
```js
const { url, loading, error } = useAppIcon(appId, iconImageId);                  // icon only
const { iconUrl, screenshots, loading, error } = useAppImages(appId, iconImageId);
// screenshots: [{ id, url }] in API order; url is null until that image's bytes load (render a frame meanwhile)
```
`useAppImages(appId, iconImageId, { enabled })` defers all requests while `enabled` is false (pair it with `useInView(ref)` from `lib/hooks.js`; `AppIcon` already fetches only near the viewport).
Also `listAppImages(appId)`, `getImageUrl(appId, imageId)`, `hasImageUrl(imageId)`, `invalidateAppImages(appId)` (after upload/remove in the publish wizard). Everything is cached per session.

### Library (per-user localStorage) — `src/lib/library.js`
Key `hommer:library:<userId>` → `{ installed, wishlist, recent }`, each an array (newest first) of app snapshots `{ id, name, summary, iconImageId, developerName, categoryId, categoryName, sourceUrl, version, githubStars, releasedAt, applicationURL, license, at }` (missing fields stay missing).
```js
const {
  installed, wishlist, recent,
  isInstalled(id), isWishlisted(id),
  addInstalled(app), removeInstalled(id),
  toggleWishlist(app) /* -> true if now saved */,
  recordView(app) /* detail page calls this */, removeRecent(id), clearRecent(),
} = useLibrary();
```
All components re-render on every change (same tab and other tabs). There is no non-React API; use the hook.

### Install state — `src/context/InstallContext.jsx`
```js
const { status, progress, install, recordGet } = useInstall(app);
// status: "idle" | "working"; progress: 0..1 for APK downloads, null otherwise
// install(): runs installApp, marks it in the library and toasts
// recordGet(): records a Get done through a plain "Get on GitHub" link (catalog apps)
```

### Other contexts
- `useAuth()` → `{ user: {id, email, role} | null, isAdmin, login, signup, logout, logoutAll }`.
- `useToast()` → `toast(message, { tone: "success" | "error" | "info", action: { label, href } | { label, onClick }, duration })`. Internal hrefs (`/library`) use the router; `http…` opens a new tab.
- `useMotion()` → `{ motion: "system" | "reduce", setMotion }` (Account preferences); `prefersReducedMotion()` for JS animations.

### Helpers — `src/lib/format.js`, `src/lib/hooks.js`, `src/lib/categoryIcons.js`
- `formatCompact(41052)` → `"41k"`, `formatCount(1234)` → `"1,234"`, `formatBytes("16980865")` → `"16 MB"`, `formatDate(iso)` → `"Nov 10, 2026"`, `hueOf(text)` (stable hue for letter avatars), `formatRelative(iso)` → `"3 weeks ago"`, `daysSince(iso)`, `pluralize(n, "app")`, `initials(text)`, `hostOf(url)` → `"newpipe.net"`, `repoOf(url)` → `"TeamNewPipe/NewPipe"`. All return `null` for missing input → hide the field.
- `useDebounce(value, ms)`, `usePageTitle("Search")` (→ "Search · hommer"; call in every page), `useMediaQuery(q)`, `readJSON(key, fallback)`, `writeJSON(key, value)`.
- `getCategoryMeta(name)` → `{ Icon, hue }` (keyword-mapped lucide icon for all 13 categories + fallback).

Honesty (SPEC, hard): show only real fields; GitHub stars as "41k stars on GitHub"; installs = installs in hommer; hide null fields; never invent ratings/reviews/downloads.

## 5. Shared components — `import { … } from "../components"` (barrel `src/components/index.js`)

| Component | Props | Example |
|---|---|---|
| `Button` | `variant` primary/secondary/ghost/danger · `size` sm/md/lg · `icon` · `iconRight` · `loading` · `block` · `to` (Link) · native props (no `href`: use a plain `<a className="btn …">` for external links) | `<Button variant="primary" icon={Upload} to="/publish">Publish</Button>` |
| `IconButton` | `icon` · `label` (required, aria-label + tooltip) · `variant` ghost/secondary · `size` · `badge` · `to` | `<IconButton icon={Share2} label="Copy link" variant="secondary" onClick={copy} />` |
| `Spinner` | `size` · `label` | `<Spinner size={16} />` |
| `Chip` | `selected` (toggle, aria-pressed) · `count` · `to` (link) | `<Chip selected={cat===id} count={12} onClick={…}>Video</Chip>` |
| `Tabs` | `tabs=[{id,label,count,icon}]` · `value` · `onChange` · `label` · `idPrefix` · `className` (`tabs--segmented` for the segmented look) | `<Tabs label="Library" value={tab} onChange={setTab} tabs={[…]} />` panel: `id={\`tabs-panel-${tab}\`}` |
| `Modal` | `open` · `onClose` · `title` · `description` · `footer` · `size` sm/md/full · `variant` center/sheet · `hideClose` · `initialFocusRef` · `className` | native `<dialog>`: focus trap, Esc, backdrop click, scroll lock |
| `ConfirmDialog` | `open` · `title` · `message` · `confirmLabel` · `tone="danger"` · `onConfirm` (may be async; throws → error shown inline) · `onCancel` · `confirmDisabled` · children (extra fields) | `<ConfirmDialog open={!!target} title={\`Delete ${target?.name}?\`} tone="danger" confirmLabel="Delete" onConfirm={del} onCancel={close} />` |
| `Skeleton`, `SkeletonText`, `AppCardSkeleton`, `LoadingRegion` | `width height radius` (sm/md/lg/pill/icon/phone) · `lines` · `variant` row/tile · `label` | `<LoadingRegion label="Loading apps"><AppCardSkeleton variant="tile" /></LoadingRegion>` |
| `EmptyState` | `icon` · `title` · children (body) · `action` · `size` md/sm · `as` (title tag, default `h2`; pass `"h3"` inside an h2 section) | `<EmptyState icon={Heart} title="No saved apps" action={<Button to="/">Discover</Button>}>…</EmptyState>` |
| `ErrorState` (in `EmptyState.jsx`) | `error` (axios error / Error / string) · `title` · `onRetry` · `size` | `<ErrorState error={err} onRetry={reload} />` |
| `SectionHeader` | `title` · `subtitle` · `eyebrow` · `action={{label,to}}` · `id` · children (right side) | `<SectionHeader title="Popular on GitHub" action={{ label: "See all", to: "/search?sort=stars" }} />` |
| `PageHeader` | `eyebrow` · `title` (h1) · `subtitle` · `actions` | `<PageHeader eyebrow="Library" title="Your apps" />` |
| `AppIcon` | `app` (id, name, iconImageId) · `size` · `src` (skip fetch) | squircle 22% + hairline; tinted letter while loading/missing |
| `AppCard` | `app` · `variant` row/tile/compact · `rank` · `showInstall` (default row only) · `subtitle` / `meta` (override, `null` hides) · `onNavigate` | `<AppCard app={a} variant="tile" />` — whole card clickable, Get button separate |
| `StarCount` | `value` (formatted) · `short` (keeps "on GitHub" for screen readers only) — renders "☆ 41k on GitHub", never a filled/yellow star | `<StarCount value={formatCompact(app.githubStars)} />` |
| `CategoryGlyph` | `name` · `size` | `<CategoryGlyph name="Video" size={44} />` |
| `PhoneScreenshot` | `src` (null → skeleton frame) · `alt` · `width` (portrait frame px, default 220) · `onClick` (makes it a zoom button) · `eager` | auto-switches to a landscape frame for wide images |
| `InstallButton` | `app` · `size` · `variant` primary/soft (soft = quiet Get for lists; primary only for a page's main action) | Get → Opening…/% → Installed |
| `WishlistButton` | `app` · `size` · `withLabel` | heart toggle + toast |
| `Stat` | `value` (null → renders nothing) · `label` · `icon` · `hint` · `variant` inline/card | `<Stat value={formatBytes(app.sizeBytes)} label="Size" />` |
| `Field` | `label` · `hint` · `error` · `optional` · `trailing` · one control child (gets id/aria wiring) | `<Field label="Name" error={e}><input className="input" … /></Field>` |
| `PasswordInput` | `<input>` props | show/hide toggle (type="button") |
| `Popover` | `open` · `onClose` · `label` · `width` · `role` · `returnFocusRef` (always end-aligned; add `popover--start` yourself if needed) | wrap trigger + popover in `.popover-anchor`; outside click + Esc close; full-width under the top bar on mobile |
| (`ErrorBoundary`) | — | lives inside `shell/Shell.jsx` and already wraps every page; not exported |

Shell pieces (`src/shell/`): `Shell`, `TopBar`, `BottomTabs`, `Footer`, `Brand`, `Avatar`, `AccountMenu`, guards `RequireAuth` / `RequireAdmin` / `MaybeShell`.

## 6. Working basic versions you take over

- **GlobalSearch** (Search builder): debounced client-side suggestions from `useCatalog` (6 apps + 3 categories + "Search for …"), combobox ARIA, ↑/↓/Enter/Esc, `/` focuses it, mirrors `?q=` on `/search`. Enter → `/search?q=`.
- **CommandPalette** (Search builder): ⌘K / Ctrl+K toggles; pages, apps, categories, "Search for …"; built on `Modal`.
- **NotificationsBell** (Library builder): items = catalog apps with `releasedAt` in the last 14 days, your installs (library), your published apps (`app.userId === user.id`); unread = newer than `hommer:notifications-seen:<userId>`; "Mark all read".

## 7. Checks before you finish

- Build: `source ~/.nvm/nvm.sh >/dev/null && nvm use 22 >/dev/null && cd <app2> && npx vite build --outDir <scratch>/build-check-$RANDOM --emptyOutDir`
- Screenshots (desktop 1440 + mobile 390, no `MOBILE OVERFLOW`, no console errors): see the task prompt (`shoot2.mjs`).
- Login page harness contract: exactly one `input[type=email]`, one `input[type=password]`, one `button[type=submit]` (foundation keeps this).

## 8. Size rewrite (2026-12-01)

The source was rewritten for minimum size with pixel- and behaviour-parity checks against the original
(`S/shrink/fe-checks/`). House style since then: no comments except one-line "why" notes, eslint directives and
`shortcut:` notes; CSS one rule per line (normalise with `fe-checks/css-compact.cjs`); JSX joined up to ~140 chars.
Merged files: discover `selectors.js`, `CategoryCard`, `PickCard`, `useIconTint` → `pages/Discover.jsx` /
`features/discover/Spotlight.jsx`; `useRail` (rail arrows + edge fade) lives in `features/discover/Shelf.jsx` and is
also used by the detail gallery; `useAppDetail` → `pages/AppDetail.jsx`; `ErrorState` → `components/EmptyState.jsx`;
`Toasts` → `context/ToastContext.jsx`; `ErrorBoundary` → `shell/Shell.jsx`; admin panel titles → `PanelTitles` in
`features/admin/charts.jsx`. Shared auth-page helpers live in `pages/auth/AuthLayout.jsx`.
