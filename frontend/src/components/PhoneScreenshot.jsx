import { useState } from "react";

export function PhoneScreenshot({ src, alt = "", width = 220, onClick, className = "", eager = false }) {
  const [landscape, setLandscape] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const frame = (
    <span className={`phone-shot ${landscape ? "is-landscape" : ""} ${src && loaded ? "is-loaded" : ""} ${className}`} style={{ "--shot-w": `${width}px` }}>
      {src ? (
        <img
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          draggable="false"
          onLoad={({ currentTarget: img }) => {
            setLandscape(img.naturalWidth > img.naturalHeight);
            setLoaded(true);
          }}
        />
      ) : null}
    </span>
  );
  if (!onClick) return frame;
  return (
    <button type="button" className="phone-shot-btn" onClick={onClick} aria-label={alt ? `Enlarge: ${alt}` : "Enlarge screenshot"}>
      {frame}
    </button>
  );
}
