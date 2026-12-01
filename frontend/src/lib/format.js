const toNumber = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
const trim = (s) => s.replace(/\.0$/, "");

export function formatCompact(value) {
  const n = toNumber(value);
  if (!Number.isFinite(n)) return null;
  if (n < 1000) return String(Math.round(n));
  if (n < 10_000) return trim((n / 1000).toFixed(1)) + "k";
  if (n < 999_500) return Math.round(n / 1000) + "k";
  return trim((n / 1_000_000).toFixed(1)) + "M";
}

export function formatCount(value) {
  const n = toNumber(value);
  return Number.isFinite(n) ? n.toLocaleString("en-US") : null;
}

export function formatBytes(value) {
  let size = toNumber(value);
  if (!Number.isFinite(size) || size <= 0) return null;
  const units = ["B", "KB", "MB", "GB"];
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${trim(size.toFixed(size < 10 && unit > 1 ? 1 : 0))} ${units[unit]}`;
}

function toDate(value) {
  const d = value === null || value === undefined || value === "" ? null : new Date(value);
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

export const formatDate = (value) => toDate(value)?.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) ?? null;

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const STEPS = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];

export function formatRelative(value) {
  const d = toDate(value);
  if (!d) return null;
  const seconds = Math.round((d.getTime() - Date.now()) / 1000);
  for (const [unit, size] of STEPS) if (Math.abs(seconds) >= size) return rtf.format(Math.trunc(seconds / size), unit);
  return "just now";
}

export function daysSince(value) {
  const d = toDate(value);
  return d ? (Date.now() - d.getTime()) / 86_400_000 : null;
}

export const pluralize = (count, singular, plural = singular + "s") => `${formatCount(count) ?? 0} ${count === 1 ? singular : plural}`;

export function initials(text) {
  if (!text) return "?";
  const base = String(text).split("@")[0].trim();
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  return ((parts.length > 1 ? parts[0][0] + parts[1][0] : base[0]) || "?").toUpperCase();
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function repoOf(url) {
  return /github\.com\/([^/]+\/[^/#?]+)/i.exec(url || "")?.[1].replace(/\.git$/, "") ?? null;
}

export function hueOf(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) % 360;
  return hash;
}
