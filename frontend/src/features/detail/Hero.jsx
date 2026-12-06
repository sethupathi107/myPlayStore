import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Download, ExternalLink, Pencil, Share2, Star } from "lucide-react";
import { AppIcon, Button, IconButton, InstallButton, Skeleton, SkeletonText, WishlistButton } from "../../components";
import { useInstall } from "../../context/InstallContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useMediaQuery } from "../../lib/hooks";
import { formatBytes, formatCompact, formatCount, formatDate, formatRelative } from "../../lib/format";

export function Breadcrumbs({ app }) {
  const chevron = <ChevronRight size={14} aria-hidden="true" />;
  return (
    <nav className="detail-crumbs" aria-label="Breadcrumb">
      <ol>
        <li>
          <Link to="/">Discover</Link>
        </li>
        {app.categoryName ? (
          <li>
            {chevron}
            <Link to={`/category/${app.categoryId}`}>{app.categoryName}</Link>
          </li>
        ) : null}
        <li>
          {chevron}
          <span aria-current="page" className="truncate">{app.name}</span>
        </li>
      </ol>
    </nav>
  );
}

export function Hero({ app, devAnchor, onInstalled }) {
  const wide = useMediaQuery("(min-width: 960px)");
  const { status } = useInstall(app);
  const { user } = useAuth();
  const toast = useToast();
  const catalog = app.applicationURL === "external";
  const prevStatus = useRef(status);
  useEffect(() => {
    if (prevStatus.current === "working" && status === "idle") onInstalled?.();
    prevStatus.current = status;
  }, [status, onInstalled]);
  async function share() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/apps/${app.id}`);
      toast(`Link to ${app.name} copied`, { tone: "success" });
    } catch {
      toast("Couldn't copy the link. Copy it from the address bar instead.", { tone: "error" });
    }
  }
  const installs = typeof app.downloads === "number" ? app.downloads : null;
  const size = formatBytes(app.sizeBytes);
  const stars = app.githubStars != null ? `${formatCount(app.githubStars)} stars on GitHub` : undefined;
  const stats = [
    { key: "stars", value: formatCompact(app.githubStars), label: "stars on GitHub", icon: Star, title: stars },
    { key: "installs", value: installs > 0 ? formatCount(installs) : null, label: installs === 1 ? "download via hommer" : "downloads via hommer" },
    { key: "version", value: app.version, label: "Version", title: app.version },
    { key: "updated", value: formatRelative(app.releasedAt), label: "Updated", title: formatDate(app.releasedAt) },
    { key: "size", value: size, label: "Size" },
    { key: "license", value: app.license, label: "License" },
  ].filter((stat) => stat.value != null && stat.value !== "");
  return (
    <section className="detail-hero" aria-labelledby="detail-title">
      <AppIcon app={app} size={wide ? 112 : 72} className="detail-hero__icon" />
      <div className="detail-hero__head">
        <h1 id="detail-title" className="detail-hero__name">{app.name}</h1>
        {app.developerName || app.categoryName ? (
          <p className="detail-hero__dev dot-sep">
            {app.developerName ? (
              <span>{devAnchor ? <a href={devAnchor} className="detail-hero__dev-link">{app.developerName}</a> : app.developerName}</span>
            ) : null}
            {app.categoryName ? (
              <span>
                <Link className="detail-hero__dev-link" to={`/category/${app.categoryId}`}>{app.categoryName}</Link>
              </span>
            ) : null}
          </p>
        ) : null}
        {app.summary ? <p className="detail-hero__summary">{app.summary}</p> : null}
        <div className="detail-hero__actions">
          <InstallButton app={app} size="lg" className="detail-hero__get" />
          <WishlistButton app={app} size="lg" withLabel={wide} />
          <IconButton icon={Share2} label="Copy link" variant="secondary" size="lg" onClick={share} />
          {!catalog && user?.id && app.userId === user.id ? (
            <Button icon={Pencil} size="lg" to={`/apps/${app.id}/edit`} className="detail-hero__edit">Edit listing</Button>
          ) : null}
        </div>
        <p className="detail-hero__note">
          {catalog || app.applicationURL === "github" ? (
            <>
              <ExternalLink size={14} aria-hidden="true" /> Get opens the latest release on GitHub
            </>
          ) : (
            <>
              <Download size={14} aria-hidden="true" /> Get downloads the APK
              {size ? ` (${size})` : ""}
            </>
          )}
        </p>
      </div>
      {stats.length ? (
        <dl className="detail-facts" aria-label="At a glance">
          {stats.map(({ key, title, value, label, icon: Icon }) => (
            <div key={key} className={`detail-facts__item is-${key}`} title={title}>
              <dt>{label}</dt>
              <dd>
                {Icon ? <Icon size={14} aria-hidden="true" /> : null}
                <span className={["version", "size", "license"].includes(key) ? "mono" : "tabular"}>{value}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

export function HeroSkeleton() {
  const wide = useMediaQuery("(min-width: 960px)");
  return (
    <div className="detail-hero is-skeleton" aria-hidden="true">
      <Skeleton width={wide ? 112 : 72} height={wide ? 112 : 72} radius="icon" className="detail-hero__icon" />
      <div className="detail-hero__head">
        <Skeleton width="min(320px, 70%)" height={wide ? 40 : 28} radius="sm" className="detail-hero__name" />
        <Skeleton width={160} height={14} className="detail-hero__dev" />
        <SkeletonText lines={2} className="detail-hero__summary" />
        <div className="detail-hero__actions">
          <Skeleton width={wide ? 168 : "100%"} height={48} radius="md" />
          <Skeleton width={48} height={48} radius="pill" />
        </div>
      </div>
      <div className="detail-facts">
        {Array.from({ length: wide ? 6 : 3 }, (_, i) => (
          <div key={i} className="detail-facts__item">
            <Skeleton width={56} height={16} />
            <Skeleton width={72} height={12} style={{ marginTop: 6 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
