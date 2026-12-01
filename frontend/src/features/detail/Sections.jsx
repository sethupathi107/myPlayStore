import { Link } from "react-router-dom";
import { ArrowUpRight, Code2, Globe, Info, Tag, UserRound } from "lucide-react";
import { AppCard, AppCardSkeleton, SectionHeader } from "../../components";
import { latestReleaseUrl } from "../../api";
import { formatBytes, formatCount, formatDate, formatRelative, hostOf, repoOf } from "../../lib/format";

const external = (href, children, className = "link detail-info__link") => (
  <a className={className} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

export function AppInfo({ app }) {
  const installs = typeof app.downloads === "number" ? app.downloads : null;
  const updated = formatDate(app.releasedAt);
  const license = app.license && /^[A-Za-z0-9.+-]+$/.test(app.license) ? external(`https://spdx.org/licenses/${app.license}.html`, app.license) : app.license;
  const rows = [
    ["Developer", app.developerName],
    ["Category", app.categoryName ? <Link className="link detail-info__link" to={`/category/${app.categoryId}`}>{app.categoryName}</Link> : null],
    ["Version", app.version],
    ["Updated", updated ? <>{updated} <span className="subtle">· {formatRelative(app.releasedAt)}</span></> : null],
    ["Size", formatBytes(app.sizeBytes)],
    ["License", license],
    ["GitHub stars", app.githubStars != null ? formatCount(app.githubStars) : null],
    ["Downloads via hommer", installs === 0 ? "None yet" : formatCount(installs)],
    ["Source code", app.sourceUrl ? external(app.sourceUrl, repoOf(app.sourceUrl) || hostOf(app.sourceUrl) || app.sourceUrl) : null],
    [
      "Get from",
      app.applicationURL === "external" || app.applicationURL === "github" ? "Latest release on GitHub" : app.applicationURL ? "APK hosted on hommer" : null,
    ],
    ["Listed on hommer", formatDate(app.createdAt)],
  ].filter(([, value]) => value != null && value !== "");
  if (!rows.length) return null;
  return (
    <section className="detail-info" aria-labelledby="detail-info-title">
      <SectionHeader id="detail-info-title" title="App info" />
      <dl className="detail-info__grid">
        {rows.map(([label, value]) => (
          <div key={label} className={`detail-info__row ${label === "Updated" || label === "Source code" ? "is-wide" : ""}`}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Links({ app }) {
  const release = latestReleaseUrl(app);
  const links = [
    app.sourceUrl && { href: app.sourceUrl, icon: Code2, label: "Source code", sub: repoOf(app.sourceUrl) || hostOf(app.sourceUrl) },
    app.website && hostOf(app.website) && { href: app.website, icon: Globe, label: "Website", sub: hostOf(app.website) },
    release && { href: release, icon: Tag, label: "Latest release", sub: app.version ? `${app.version} on GitHub` : "Releases on GitHub" },
  ].filter(Boolean);
  if (!links.length) return null;
  return (
    <section className="detail-links" aria-labelledby="detail-links-title">
      <SectionHeader id="detail-links-title" title="Links" />
      <ul className="detail-links__list">
        {links.map(({ href, icon: Icon, label, sub }) => (
          <li key={label}>
            {external(
              href,
              <>
                <span className="detail-links__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="detail-links__text">
                  <span className="detail-links__label">{label}</span>
                  {sub ? <span className="detail-links__sub truncate">{sub}</span> : null}
                </span>
                <ArrowUpRight size={16} aria-hidden="true" className="detail-links__arrow" />
                <span className="visually-hidden"> (opens in a new tab)</span>
              </>,
              "detail-links__item"
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Attribution({ app }) {
  const catalog = app.applicationURL === "external";
  const repo = app.sourceUrl ? external(app.sourceUrl, repoOf(app.sourceUrl) || hostOf(app.sourceUrl), "link") : null;
  return (
    <aside className="detail-credit" aria-label={catalog ? "Attribution" : "About this listing"}>
      <span className="detail-credit__icon" aria-hidden="true">{catalog ? <Info size={18} /> : <UserRound size={18} />}</span>
      {catalog ? (
        <p>
          Listing, icon and screenshots from {repo || "the project's public repository"}
          {app.license ? ` (${app.license})` : ""}. {app.name} is an independent open-source project, not affiliated with hommer.
        </p>
      ) : (
        <p>
          {app.name} was published to hommer by a community developer.{" "}
          {app.applicationURL === "github" && repo ? <>Get opens the latest release of {repo}.</> : "The APK you download is the file they uploaded."}
        </p>
      )}
    </aside>
  );
}

export function MoreInCategory({ app, apps, loading }) {
  if (!loading && !apps.length) return null;
  return (
    <section className="detail-more" aria-labelledby="detail-more-cat">
      <SectionHeader
        id="detail-more-cat"
        title={app.categoryName ? `More in ${app.categoryName}` : "More like this"}
        action={app.categoryId ? { label: "See all", to: `/category/${app.categoryId}` } : undefined}
      />
      <div className="rail detail-more__rail">
        {loading
          ? Array.from({ length: 6 }, (_, i) => <AppCardSkeleton key={i} variant="tile" />)
          : apps.map((item) => <AppCard key={item.id} app={item} variant="tile" subtitle={item.developerName || null} />)}
      </div>
    </section>
  );
}

export function MoreFromDeveloper({ app, apps, total }) {
  if (!apps.length) return null;
  return (
    <section className="detail-more" id="more-from-developer" aria-labelledby="detail-more-dev">
      <SectionHeader
        id="detail-more-dev"
        title={`More from ${app.developerName}`}
        subtitle={total > apps.length ? `Top ${apps.length} of ${total} apps` : total === 1 ? "1 other app" : `${total} other apps`}
      />
      <div className="grid-rows detail-more__rows">{apps.map((item) => <AppCard key={item.id} app={item} variant="row" />)}</div>
    </section>
  );
}
