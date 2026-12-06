import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { AppIcon, Button, IconButton, InstallButton, PhoneScreenshot, Skeleton, StarCount, WishlistButton } from "../../components";
import { formatCompact, formatRelative } from "../../lib/format";
import { useInView, useMediaQuery } from "../../lib/hooks";
import { useAppImages } from "../../lib/useAppImages";

export const dayNumber = () => Math.floor(Date.now() / 86_400_000);

const firstShots = ({ screenshots, loading }, n) => (loading ? Array.from({ length: n }, (_, id) => ({ id })) : screenshots.slice(0, n));
const version = (v) => (v ? String(v).replace(/^v?(?=\d)/i, "v") : null);

export function Spotlight({ apps, label }) {
  const [index, setIndex] = useState(() => dayNumber() % apps.length);
  const app = apps[index % apps.length];
  const images = useAppImages(app.id, app.iconImageId);
  const compact = useMediaQuery("(max-width: 959.98px)");
  const size = compact ? "md" : "lg";
  const shots = firstShots(images, 3);
  const stars = formatCompact(app.githubStars);
  const updated = formatRelative(app.releasedAt);
  const go = (step) => setIndex((index + step + apps.length) % apps.length);
  const onKeyDown = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step && !event.altKey && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      go(step);
    }
  };
  return (
    <section className={`discover-spot ${shots.length ? "" : "is-shotless"}`} aria-labelledby="discover-spot-name" aria-roledescription="spotlight">
      <div className="discover-spot__body" key={app.id}>
        <div className="discover-spot__id">
          <AppIcon app={app} size={compact ? 56 : 72} src={images.iconUrl || undefined} />
          <div className="discover-spot__titles">
            <h2 id="discover-spot-name" className="discover-spot__name" title={app.name}>
              <Link to={`/apps/${app.id}`}>{app.name}</Link>
            </h2>
            {app.developerName ? <p className="discover-spot__dev">by {app.developerName}</p> : null}
          </div>
        </div>
        {app.summary ? <p className="discover-spot__summary">{app.summary}</p> : null}
        <p className="discover-spot__meta">
          {stars ? <StarCount value={stars} /> : null}
          {app.categoryName ? <Link to={`/category/${app.categoryId}`} className="discover-spot__cat">{app.categoryName}</Link> : null}
          {version(app.version) ? <span className="mono discover-spot__version" title={`Version ${version(app.version)}`}>{version(app.version)}</span> : null}
          {updated ? <span>Updated {updated}</span> : null}
          {app.license ? <span className="mono">{app.license}</span> : null}
        </p>
        <div className="discover-spot__cta">
          <InstallButton app={app} size={size} />
          <Button size={size} variant="secondary" iconRight={ArrowRight} to={`/apps/${app.id}`}>Details</Button>
          <WishlistButton app={app} size={size} />
        </div>
      </div>
      {shots.length ? (
        <Link to={`/apps/${app.id}`} className="discover-spot__shots" key={`shots-${app.id}`} tabIndex={-1} aria-hidden="true">
          {shots.map((shot, i) => (
            <PhoneScreenshot key={shot.id} src={shot.url || null} alt={`${app.name} screenshot ${i + 1}`} width={compact ? 120 : 176} eager className="discover-spot__shot" />
          ))}
        </Link>
      ) : null}
      {apps.length > 1 ? (
        <div className="discover-spot__switch" role="group" aria-label={`${label}s`} onKeyDown={onKeyDown}>
          <span className="discover-spot__label">{label}</span>
          <IconButton icon={ChevronLeft} label="Previous pick" size="sm" variant="secondary" onClick={() => go(-1)} />
          <span className="discover-spot__count tabular" aria-live="polite">
            <span className="visually-hidden">Showing pick </span>
            {index + 1}
            <span aria-hidden="true"> / </span>
            <span className="visually-hidden"> of </span>
            {apps.length}
          </span>
          <IconButton icon={ChevronRight} label="Next pick" size="sm" variant="secondary" onClick={() => go(1)} />
        </div>
      ) : null}
    </section>
  );
}

export function PickCard({ app }) {
  const ref = useRef(null);
  const images = useAppImages(app.id, app.iconImageId, { enabled: useInView(ref) });
  const stars = formatCompact(app.githubStars);
  const shots = firstShots(images, 2);
  const icon = images.iconUrl || undefined;
  return (
    <article ref={ref} className="discover-pick">
      <div className="discover-pick__media" aria-hidden="true">
        {shots.length ? (
          shots.map((shot) => <PhoneScreenshot key={shot.id} src={shot.url || null} width={118} className="discover-pick__shot" />)
        ) : (
          <AppIcon app={app} size={96} src={icon} />
        )}
      </div>
      <div className="discover-pick__head">
        <AppIcon app={app} size={44} src={icon} />
        <div className="discover-pick__titles">
          <h3 className="discover-pick__name">
            <Link to={`/apps/${app.id}`} className="discover-pick__link">{app.name}</Link>
          </h3>
          {app.categoryName ? <p className="discover-pick__cat">{app.categoryName}</p> : null}
        </div>
      </div>
      {app.summary ? <p className="discover-pick__summary">{app.summary}</p> : null}
      <div className="discover-pick__foot">
        {stars ? <StarCount value={stars} /> : <span />}
        <span className="discover-pick__action">
          <InstallButton app={app} size="sm" variant="soft" />
        </span>
      </div>
    </article>
  );
}

export function PickCardSkeleton() {
  return (
    <div className="discover-pick is-skeleton" aria-hidden="true">
      <div className="discover-pick__media">
        {[0, 1].map((i) => <PhoneScreenshot key={i} src={null} width={118} className="discover-pick__shot" />)}
      </div>
      <div className="discover-pick__head">
        <Skeleton width={44} height={44} radius="icon" />
        <div className="discover-pick__titles">
          <Skeleton width="70%" height={14} />
          <Skeleton width="45%" height={12} />
        </div>
      </div>
      <Skeleton width="90%" height={12} />
    </div>
  );
}
