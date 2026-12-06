# hommer design

hommer is a store for real open-source Android apps. People come to **find, judge and get apps** (an "operate" product UI), and app pages also have to **make the case for an app** ("persuade"). The interface should feel like a well-kept catalog: calm, exact, quick to scan. App icons and real screenshots carry the colour; the interface itself stays quiet.

Tokens live in `src/styles/tokens.css`. Use them; do not hard-code colours, sizes, radii or shadows.

## Type

| Role | Font | Notes |
|---|---|---|
| Page and section headings, app names in heroes | Schibsted Grotesk (`--font-display`) | 600–700, tracking `--tracking-display` at most. Never all caps. |
| Body, UI labels, buttons | IBM Plex Sans (`--font-body`) | 15px base; 1.6 line height for paragraphs; keep reading width under ~70ch. |
| Technical data: versions, licenses, sizes, endpoints, counts in tables | IBM Plex Mono (`--font-mono`) | Use sparingly, for values, not labels. |

- Hierarchy comes from size, weight and space. One h1 per page; never skip heading levels.
- Smallest text is `--fs-2xs` (12px). Metadata is `--fs-xs`/`--fs-sm`, `--text-2` or `--text-3`.
- No kicker labels above headings ("ADMIN", "EDITORS' PICK", "Developer console"). Put context in a breadcrumb, the subtitle, or the heading itself.
- No all-caps text except real acronyms. No wide letter-spacing on running text.

## Colour

- One accent: amber (`--accent`), the same brand in both themes. It marks the primary action on a screen, the current selection and focus. Most screens have one amber button at most.
- Text and icons on light backgrounds use `--accent-text` (dark amber) for contrast. Links are `--text` with an underline, or `--accent-text`.
- Neutrals: graphite in dark, cool off-white in light. Never cream/beige, never pure black.
- No gradients on text, no glows, no radial "halo" backgrounds, no neon accents on dark.
- Status never relies on colour alone: pair it with a word or an icon (e.g. "Live", "Failed", a check mark).
- All text meets WCAG AA (4.5:1; 3:1 for large text and control borders) in both themes.
- Focus rings use `--focus` (amber in dark, dark amber in light: plain amber is under 3:1 on white).

## Shape, depth, motion

- Radii: 6px controls (`--radius-sm`), 8px buttons (`--radius-md`), 10px panels (`--radius-lg`), 22% for app icons. Pills only for chips/tags and avatars/icon buttons.
- Depth comes from surface steps (`--bg` → `--surface-1` → `--surface-2`) and 1px borders (`--hairline`, `--hairline-strong`). Shadows only on things that float: popovers, menus, dialogs, toasts (`--shadow-2`, `--shadow-3`).
- No glass/blur, no hard offset shadows, no thick coloured side stripes, no hover lifts (`translateY`), no bounce/elastic easing, no pulsing or blinking decoration. Transitions are 120–240ms ease-out and respect reduced motion.

## Layout

- Container `--content-max` (1200px) with `--gutter`. 8px spacing scale (`--space-*`).
- A heading sits closer to its content than to the section above it (section gap ≥ 3× the heading-to-content gap).
- Prefer **lists with dividers** for collections people scan (rankings, search results, settings, tables). Use cards only when an item is visually rich (screenshots) and never put a card inside a card.
- Avoid grids of identical boxes. Vary the shape of sections on a long page (a ranked list, a screenshot strip, a compact icon grid).
- Facts about an app (stars, version, size, license, updated) are a compact metadata row or definition list, not big KPI tiles.
- Icons sit beside their label, not stacked in a coloured tile above a heading.
- Phones: nothing touches the screen edge, nothing overflows sideways, touch targets ≥ 44px.

## Components (src/styles/components.css)

- `.btn--primary` amber, `.btn--secondary` neutral surface with border, `.btn--ghost` text-only. Small corner radius.
- `.chip` for filters and categories (pill).
- `.card`: flat panel with a 1px border. Use for forms and rich items, not as a wrapper around every section.
- `.stat--card`: a flat statistic with a top rule (value + label), for admin and monitor numbers.
- `.empty-state`: plain icon, title, one sentence, one action.
- `PageHeader` / `SectionHeader`: title + optional subtitle + actions. No kicker label above the title.

## Copy

- Plain and specific: say what a thing does and what happens next. No marketing claims, no "Not X. Y." contrasts.
- Sentence case for headings, buttons and labels. Few em dashes.

## Checking a change

Look at every touched page in both themes at 1440px and 390px wide, with the keyboard, and with long content. Things to catch: text over ~70ch wide, overflow or clipped menus, a heading floating far from its content, contrast, focus visibility.
