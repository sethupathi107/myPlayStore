import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, Star } from "lucide-react";
import { AppIcon, Button, IconButton, InstallButton, PhoneScreenshot, Skeleton, Stat, StarCount, WishlistButton } from "../../components";
import { formatCompact, formatRelative } from "../../lib/format";
import { useInView, useMediaQuery } from "../../lib/hooks";
import { useAppImages } from "../../lib/useAppImages";

export const dayNumber = () => Math.floor(Date.now() / 86_400_000);
const tints = new Map();

function measure(img) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 24, 24);
    const data = ctx.getImageData(0, 0, 24, 24).data;
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b, a] = data.subarray(i, i + 4);
      const weight = (a / 255) * ((Math.max(r, g, b) - Math.min(r, g, b)) / 255) ** 2;
      sum[0] += r * weight;
      sum[1] += g * weight;
      sum[2] += b * weight;
      sum[3] += weight;
    }
    if (sum[3] < 4) return null;
    const [r, g, b] = sum.slice(0, 3).map((v) => v / sum[3] / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d < 0.08) return null;
    const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return `${Math.round((h * 60 + 360) % 360)} 72% 58%`;
  } catch {
    return null;
  }
}

function useIconTint(url) {
  const [tint, setTint] = useState(() => (url && tints.has(url) ? { url, value: tints.get(url) } : null));
  useEffect(() => {
    if (!url) return undefined;
    let alive = true;
    const done = (value) => {
      tints.set(url, value);
      if (alive) setTint({ url, value });
    };
    if (tints.has(url)) done(tints.get(url));
    else {
      const img = new Image();
      img.onload = () => done(measure(img));
      img.src = url;
    }
    return () => {
      alive = false;
    };
  }, [url]);
  return tint?.url === url ? tint.value : null;
}

const firstShots = ({ screenshots, loading }, n) => (loading ? Array.from({ length: n }, (_, id) => ({ id })) : screenshots.slice(0, n));

export function Spotlight({ apps, label }) {
  const [index, setIndex] = useState(() => dayNumber() % apps.length);
  const app = apps[index % apps.length];
  const images = useAppImages(app.id, app.iconImageId);
  const tint = useIconTint(images.iconUrl);
  const compact = useMediaQuery("(max-width: 959.98px)");
  const size = compact ? "md" : "lg";
  const shots = firstShots(images, 3);
  const go = (step) => setIndex((index + step + apps.length) % apps.length);
  return (
    <section
      className={`discover-spot ${shots.length ? "" : "is-shotless"}`}
      aria-labelledby="discover-spot-name"
      aria-roledescription="spotlight"
      style={tint ? { "--spot-hsl": tint } : undefined}
    >
      <div className="discover-spot__body" key={app.id}>
        <span className="discover-spot__eyebrow">
          <Sparkles size={14} aria-hidden="true" />
          {label}
        </span>
        <div className="discover-spot__id">
          <AppIcon app={app} size={compact ? 64 : 84} src={images.iconUrl || undefined} className="discover-spot__icon" />
          <div className="discover-spot__titles">
            <h2 id="discover-spot-name" className="discover-spot__name" data-long={app.name.length > 14 || undefined} title={app.name}>
              <Link to={`/apps/${app.id}`}>{app.name}</Link>
            </h2>
            <p className="discover-spot__dev">{app.developerName ? `by ${app.developerName}` : " "}</p>
          </div>
        </div>
        <p className="discover-spot__summary">{app.summary}</p>
        <div className="discover-spot__facts">
          <Stat value={formatCompact(app.githubStars)} label="stars on GitHub" icon={Star} className="discover-spot__stars" />
          <Stat
            value={app.categoryName ? <Link to={`/category/${app.categoryId}`}>{app.categoryName}</Link> : null}
            label="Category"
            className="discover-spot__cat"
          />
          <Stat value={app.version ? `v${String(app.version).replace(/^v/i, "")}` : null} label="Version" className="discover-spot__version" />
          <Stat value={formatRelative(app.releasedAt)} label="Updated" />
          <Stat value={app.license} label="License" className="discover-spot__license" />
        </div>
        <div className="discover-spot__cta">
          <InstallButton app={app} size={size} />
          <Button size={size} variant="secondary" iconRight={ArrowRight} to={`/apps/${app.id}`}>Details</Button>
          <WishlistButton app={app} size={size} />
        </div>
      </div>
      {shots.length ? (
        <Link to={`/apps/${app.id}`} className="discover-spot__shots" key={`shots-${app.id}`} tabIndex={-1} aria-hidden="true">
          {shots.map((shot, i) => (
            <PhoneScreenshot
              key={shot.id}
              src={shot.url || null}
              alt={`${app.name} screenshot ${i + 1}`}
              width={compact ? 148 : 190}
              eager
              className={`discover-spot__shot discover-spot__shot--${i}`}
            />
          ))}
        </Link>
      ) : null}
      {apps.length > 1 ? (
        <div className="discover-spot__switch" role="group" aria-label={`${label}s`}>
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
  const tint = useIconTint(images.iconUrl);
  const stars = formatCompact(app.githubStars);
  const shots = firstShots(images, 2);
  const icon = images.iconUrl || undefined;
  return (
    <article ref={ref} className="discover-pick" style={tint ? { "--pick-hsl": tint } : undefined}>
      <div className="discover-pick__media" aria-hidden="true">
        {shots.length ? (
          shots.map((shot) => <PhoneScreenshot key={shot.id} src={shot.url || null} width={118} className="discover-pick__shot" />)
        ) : (
          <AppIcon app={app} size={96} src={icon} />
        )}
      </div>
      <div className="discover-pick__head">
        <AppIcon app={app} size={52} src={icon} />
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
        <Skeleton width={52} height={52} radius="icon" />
        <div className="discover-pick__titles">
          <Skeleton width="70%" height={14} />
          <Skeleton width="45%" height={12} />
        </div>
      </div>
      <Skeleton width="90%" height={12} />
    </div>
  );
}
