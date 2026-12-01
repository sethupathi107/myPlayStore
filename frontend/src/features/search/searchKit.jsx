import { useMemo, useSyncExternalStore } from "react";
import { useAuth } from "../../context/AuthContext";
import { matchApps } from "../../lib/catalog";

export const SORTS = [
  { id: "relevance", label: "Best match" },
  { id: "stars", label: "Most stars" },
  { id: "updated", label: "Recently updated" },
  { id: "name", label: "Name" },
];
const SORT_ALIASES = { best: "relevance", popular: "stars", recent: "updated", new: "updated", az: "name" };

export function readSort(value, fallback) {
  const id = SORT_ALIASES[value] || value;
  return SORTS.some((sort) => sort.id === id) ? id : fallback;
}

const time = (iso) => {
  const t = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(t) ? -Infinity : t;
};
const byName = (a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" });
const COMPARE = {
  stars: (a, b) => (b.githubStars ?? -1) - (a.githubStars ?? -1) || byName(a, b),
  updated: (a, b) => time(b.releasedAt) - time(a.releasedAt) || byName(a, b),
  name: byName,
};

export function searchApps(apps, query, sort) {
  const q = query.trim();
  const hits = q ? matchApps(apps, q, Infinity) : [...apps];
  return sort === "relevance" && q ? hits : hits.sort(COMPARE[sort] || COMPARE.stars);
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const next = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row[j];
      row[j] = next;
    }
  }
  return row[b.length];
}

export function closestApps(apps, query, limit = 3) {
  const q = query.trim().toLowerCase();
  if (q.length < 3) return [];
  const budget = q.length <= 5 ? 1 : 2;
  return apps
    .map((app) => {
      const name = (app.name || "").toLowerCase();
      const parts = [name, ...name.split(/[\s\-–:]+/)].filter(Boolean);
      return [Math.min(...parts.map((part) => distance(q, part.slice(0, q.length + budget)))), app];
    })
    .filter(([d]) => d <= budget)
    .sort((a, b) => a[0] - b[0] || (b[1].githubStars ?? 0) - (a[1].githubStars ?? 0))
    .slice(0, limit)
    .map(([, app]) => app);
}

export function Highlight({ text, query }) {
  const words = String(query || "").split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!text || !words.length) return text || null;
  return String(text)
    .split(new RegExp(`(${words.join("|")})`, "ig"))
    .map((part, i) => (i % 2 ? <mark key={i} className="search-mark">{part}</mark> : part));
}

const PREFIX = "hommer:search:recent:";
const listeners = new Set();

function subscribe(listener) {
  listeners.add(listener);
  const onStorage = (event) => (event.key === null || event.key.startsWith(PREFIX)) && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readRaw(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function parse(raw) {
  try {
    const list = JSON.parse(raw || "[]");
    return Array.isArray(list) ? list.filter((item) => typeof item === "string" && item.trim()) : [];
  } catch {
    return [];
  }
}

export function useRecentSearches() {
  const { user } = useAuth();
  const key = PREFIX + (user?.id || "anon");
  const raw = useSyncExternalStore(subscribe, () => readRaw(key));
  const recent = useMemo(() => parse(raw), [raw]);
  const save = (update) => {
    try {
      localStorage.setItem(key, JSON.stringify(update(parse(readRaw(key))).slice(0, 8)));
    } catch {}
    listeners.forEach((listener) => listener());
  };
  return {
    recent,
    add: (query) => {
      const q = query.trim();
      if (q) save((list) => [q, ...list.filter((item) => item.toLowerCase() !== q.toLowerCase())]);
    },
    remove: (query) => save((list) => list.filter((item) => item !== query)),
    clear: () => save(() => []),
  };
}
