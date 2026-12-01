# hommer — product spec for the new frontend

A brand-new React frontend (built from scratch) for **hommer**, an app store for
**real open-source Android apps**. It must look and behave like a real, shipped
store product (think the polish of a first-party app store), not a demo.

## Stack and rules
- React 18 + react-router-dom 6 + axios + lucide-react ONLY (already installed via the
  symlinked node_modules — never run npm install, never add packages). Plain JavaScript, no TypeScript.
- Vite dev server for this workspace runs at http://localhost:5185 with hot reload and proxies
  `/v1` to the local test backend. Production builds read `VITE_API_URL` (default `/v1`).
- Every node/npx shell command must start with `source ~/.nvm/nvm.sh >/dev/null && nvm use 22 >/dev/null &&`.
- Never touch anything outside this workspace except running the screenshot tool.
  Never touch the backend, docker, git, or other workspaces.
- Google Fonts may be loaded from index.html. No other external runtime assets.

## Data (local test backend; same API as production)
60 real open-source apps (NewPipe, Termux, Organic Maps, Aegis, Wikipedia, AnkiDroid,
Unciv, Element, Mastodon, Thunderbird/K-9 Mail, Breezy Weather…) in 13 categories:
Communication, Developer Tools, Education, Finance, Games, Health & Fitness,
Maps & Navigation, Music & Audio, Photography, Productivity, Security & Privacy, Utilities, Video.
Plus any apps users publish themselves.

App fields (lists return a subset; `GET /app/id` returns all):
`id, name, summary, description (plain text, \n paragraphs and "• " bullets), categoryId,
categoryName (lists), iconImageId, developerName, license (nullable SPDX id), sourceUrl
(GitHub repo), website (nullable), version, releasedAt (ISO), sizeBytes (string, bytes, nullable),
githubStars (int, nullable), downloads (installs in THIS store; 0 for most apps at first),
createdAt, userId, applicationURL ("external" for catalog apps)`.
User-published apps may have null summary/developerName/version/etc. — always degrade gracefully.

Images: `GET /images?applicationId=` lists an app's images `{id, filename, ...}`. The icon is the
image whose id equals `iconImageId`; every other image is a phone screenshot (portrait, ~540×960;
a few are landscape). Fetch bytes with the existing `imagesApi.getObjectUrl(appId, imageId)`
(authenticated blob → object URL, cached). Every catalog app has an icon + 2–4 screenshots.

## API client
Start from the old app's client: `OLD/src/api.js` (OLD = path given in your prompt). Keep its
axios instance, auth token storage and refresh-token retry logic exactly; you may reorganise the
file. Endpoints: authApi (signup, signin, logout, logoutAll, forgotPassword, resetPassword,
deleteAccount, changePassword), appsApi (list(page,limit,{categoryId,mine,excludeId}), search(q,
categoryId,page,limit), hot(limit), hotByCategory(limit), trending(days,limit),
trendingByCategory(days,limit), getById, create(formData), update(formData), remove, download),
imagesApi (list, upload, remove, getObjectUrl), categoriesApi (list, create, remove), adminApi (…).
Also read OLD/src/context/AuthContext.jsx and OLD/src/context/InstallContext.jsx for the auth and
install flows — reuse the logic, rewrite the UI.

**Install flow (changed):** `appsApi.download(id)` for a catalog app now responds with JSON
`{ external: true, url }` (the backend has recorded the install). The client must detect JSON,
open `url` in a new tab (`window.open(url, "_blank", "noopener")`) and toast
"Opening <name>'s latest release on GitHub". For user-published apps the response is an APK blob:
save it as before. The button states: Get → Opening…/progress → "Installed" (persisted per user in
localStorage so the Library can list installs).

## Honesty rules (hard)
- NO fake ratings, reviews, star scores, download counts, developers or versions. Show only real
  data: GitHub stars ("41k stars on GitHub"), installs in hommer, version, updated date, size,
  license, developer, source link. If a field is null, hide it — never invent.
- A personal "Your rating" stored only in localStorage is allowed if clearly personal.
- Every catalog app page shows attribution: "Listing, icon and screenshots from <repo link>
  (<license>). <Name> is an independent open-source project, not affiliated with hommer."
  The site footer/about states that catalog apps are open-source projects credited to their authors.

## Information architecture (routes)
Auth: `/login`, `/signup`, `/forgot-password`, `/reset-password`
App (signed in): `/` Discover · `/categories` all categories · `/category/:id` ·
`/search?q=&category=&sort=` · `/apps/:id` detail · `/library?tab=installed|wishlist|recent` ·
`/developer` (my published apps) · `/publish` and `/apps/:id/edit` (publish wizard) ·
`/account` · `/admin` (+ `/admin/exports`, `/admin/categories`) · `/404`.

## App shell
- Desktop (≥ 960px): sticky top app bar — brand, primary nav with text labels (Discover,
  Categories, Library, Developer), a prominent global search field with live suggestions
  (apps with icons + categories, keyboard navigable, Enter → /search?q=), notifications bell,
  avatar menu (Account, Admin if admin, Sign out). ⌘K / Ctrl+K opens a command palette.
- Mobile (< 960px): compact top bar (brand, search icon → /search, bell, avatar) and a bottom tab
  bar WITH LABELS (Discover, Categories, Search, Library, Account). Content is padded so nothing is
  ever covered. NO floating dock that covers content.
- Footer: about/attribution, links.

## Design direction — "Aurora Glass", grown up
Dark base; a subtle aurora/mesh glow (static or very slow drift; off under
prefers-reduced-motion); glass used sparingly (max ~6 backdrop-filter uses app-wide; never blur
on long lists); one primary accent for CTAs (no rainbow pills); real app icons in a 22%-radius
squircle mask with a hairline; screenshots in rounded phone-shaped frames; strong typography
(pick a distinctive but readable pairing); generous but dense-enough store layouts; consistent
spacing scale; visible focus rings; WCAG AA contrast; skeleton loaders for every async view;
friendly empty and error states. It must look original — do not copy any existing store or brand.
Hard: no horizontal overflow at 390px; everything works with keyboard; honor reduced motion.

## Features (all real, all functional)
- Discover: hero spotlight of an editors' pick with its real screenshots; "Editors' picks"
  (NewPipe, Organic Maps, Aegis Authenticator, AnkiDroid, Breezy Weather, Unciv, StreetComplete,
  Termux — match by name, skip missing); "Popular on GitHub" (by githubStars); "Recently updated"
  (by releasedAt); "Trending in hommer" (only shown when some app has downloads > 0); category
  shelves; "Because you viewed …" from recently viewed. Category quick-links.
- App detail: header (icon, name, developer, category link, stars, installs, size, version,
  updated, license), Get/Installed button (install flow above), wishlist toggle, share (copy link
  → toast), screenshot gallery (snap carousel + full-screen lightbox, arrows/Esc/swipe), About
  (expand/collapse long text), App info table, Links (source code, website, latest release),
  "More in <category>", "More from <developer>", attribution block. Records "recently viewed".
- Search: URL-synced query, instant results while typing (debounced), category filter chips,
  sort (Best match, Most stars, Recently updated, Name), result count, recent searches
  (localStorage), great empty state with suggestions.
- Categories: grid of all categories with real icons (keyword-mapped lucide icons) and app counts;
  category page with sort + grid/list toggle.
- Library: tabs Installed / Wishlist / Recently viewed (localStorage, per user id), empty states.
- Notifications: bell dropdown derived from real data — apps updated in the last 14 days
  (releasedAt), your installs, your published apps; unread badge; mark all read (localStorage).
- Developer: "Your apps" console (cards with installs, edit/delete with confirm), Publish wizard
  (steps: Details → Icon & screenshots → APK → Review & submit) using appsApi.create/update and
  imagesApi.upload/remove; validation and progress; edit mode at /apps/:id/edit.
- Account: profile, change password, sign out everywhere, delete account (confirm),
  preferences (reduced motion toggle).
- Admin: overview (KPIs, downloads per day, downloads/apps by category charts), CSV exports,
  categories management — same features as the old app, restyled.

## Test harness contract (do not break)
The login page has exactly one `input[type="email"]`, one `input[type="password"]` and one
`button[type="submit"]`. Screenshot tool:
`<NODE> && cd TOOLS && FE=OLDFE node shoot2.mjs http://localhost:5185 <outDir> [routes.json]`
(paths/ids explained in your prompt). It logs in as the local test admin, screenshots each
route, and reports page errors and mobile overflow. You can pass your own routes.json.
