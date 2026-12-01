import { Download, ExternalLink } from "lucide-react";
import { latestReleaseUrl } from "../api";
import { useInstall } from "../context/InstallContext";
import { Spinner } from "./Spinner";

export function InstallButton({ app, size = "md", variant = "primary", className = "" }) {
  const { status, progress, install, recordGet } = useInstall(app);
  const name = app?.name || "app";
  const classes = `btn btn--primary btn--${size} install-btn install-btn--${variant} ${className}`;
  const iconSize = size === "sm" ? 15 : 17;
  const linked = app?.applicationURL === "external" || app?.applicationURL === "github";
  const releaseUrl = linked ? latestReleaseUrl(app) || app.website : null;
  if (releaseUrl) {
    const onClick = (event) => {
      event.stopPropagation();
      recordGet();
    };
    return (
      <a className={classes} href={releaseUrl} target="_blank" rel="noopener noreferrer" onClick={onClick} aria-label={`Get ${name} on GitHub (opens in a new tab)`}>
        <span className="btn__label">{size === "sm" ? "Get" : "Get on GitHub"}</span>
        <ExternalLink size={iconSize} aria-hidden="true" />
      </a>
    );
  }
  const working = status === "working";
  const percent = progress != null ? Math.round(progress * 100) : null;
  return (
    <button
      type="button"
      className={`${classes} ${working ? "is-working" : ""}`}
      onClick={install}
      disabled={working}
      aria-busy={working || undefined}
      aria-label={working ? `Downloading ${name}` : `Download ${name} APK`}
      style={percent != null ? { "--progress": `${percent}%` } : undefined}
    >
      {working ? <Spinner size={size === "sm" ? 14 : 16} /> : <Download size={iconSize} aria-hidden="true" />}
      <span className="btn__label">{working ? (percent != null ? `${percent}%` : "Downloading…") : size === "sm" ? "APK" : "Download APK"}</span>
    </button>
  );
}
