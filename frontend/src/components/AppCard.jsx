import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { AppIcon } from "./AppIcon";
import { InstallButton } from "./InstallButton";
import { formatCompact } from "../lib/format";

export function AppCard({ app, variant = "row", rank, showInstall = variant === "row", subtitle, meta, onNavigate }) {
  const row = variant === "row";
  const stars = formatCompact(app.githubStars);
  const secondLine =
    subtitle !== undefined ? subtitle : row ? app.summary || app.developerName : app.categoryName || app.developerName || (variant === "compact" && app.summary);
  const metaContent =
    meta !== undefined ? (
      meta
    ) : row ? (
      <>
        {app.categoryName ? <span>{app.categoryName}</span> : null}
        {stars ? <StarCount value={stars} /> : null}
      </>
    ) : variant === "tile" && stars ? (
      <StarCount value={stars} />
    ) : null;
  return (
    <article className={`app-card app-card--${variant}`}>
      {rank != null ? <span className="app-card__rank tabular">{rank}</span> : null}
      <AppIcon app={app} size={variant === "tile" ? 72 : variant === "compact" ? 40 : 56} />
      <div className="app-card__body">
        <h3 className="app-card__name">
          <Link to={`/apps/${app.id}`} className="app-card__link" onClick={onNavigate}>{app.name}</Link>
        </h3>
        {secondLine ? <p className="app-card__sub">{secondLine}</p> : null}
        {metaContent ? <div className="app-card__meta">{metaContent}</div> : null}
      </div>
      {showInstall ? (
        <div className="app-card__action">
          <InstallButton app={app} size="sm" variant="soft" />
        </div>
      ) : null}
    </article>
  );
}

export const StarCount = ({ value, short = false, className = "" }) => (
  <span className={`star-count ${className}`} title={`${value} stars on GitHub`}>
    <Star size={13} aria-hidden="true" />
    <span className="tabular">{value}</span>
    <span className="visually-hidden"> stars</span>
    <span className={short ? "visually-hidden" : "star-count__src"}> on GitHub</span>
  </span>
);
