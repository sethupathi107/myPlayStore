import { useRef } from "react";
import { hasImageUrl, useAppIcon } from "../lib/useAppImages";
import { useInView } from "../lib/hooks";
import { hueOf } from "../lib/format";

export function AppIcon({ app, size = 56, src, className = "" }) {
  const ref = useRef(null);
  const near = useInView(ref) || hasImageUrl(app?.iconImageId);
  const { url, loading } = useAppIcon(src || !near ? null : app?.id, src ? null : app?.iconImageId);
  const image = src || url;
  return (
    <span
      ref={ref}
      className={`app-icon ${image ? "has-image" : ""} ${loading || (!near && app?.iconImageId) ? "is-loading" : ""} ${className}`}
      style={{ width: size, height: size, "--icon-hue": hueOf(app?.name || ""), fontSize: Math.round(size * 0.42) }}
    >
      {image ? (
        <img src={image} alt="" width={size} height={size} draggable="false" />
      ) : (
        <span className="app-icon__letter" aria-hidden="true">{(app?.name || "?").trim().charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}
