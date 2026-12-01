import { useEffect, useMemo, useSyncExternalStore } from "react";
import { appsApi, categoriesApi } from "../api";

const PAGE = 100;
const INITIAL = { apps: null, categories: null, error: null, loading: false };
let state = INITIAL;
let inflight = null;
const listeners = new Set();

function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

async function fetchAllApps() {
  const first = await appsApi.list(1, PAGE);
  const results = [...(first.results || [])];
  for (let page = 2; page <= Math.ceil((first.total || 0) / PAGE); page += 1) results.push(...((await appsApi.list(page, PAGE)).results || []));
  return results;
}

function loadCatalog(force) {
  if (inflight) return inflight;
  if (state.apps && !force) return Promise.resolve(state);
  set({ loading: true, error: null });
  inflight = Promise.all([fetchAllApps(), categoriesApi.list()])
    .then(([apps, categories]) => {
      const sorted = [...(categories || [])].sort((a, b) => a.name.localeCompare(b.name));
      const names = new Map(sorted.map((c) => [c.id, c.name]));
      set({ apps: apps.map((app) => ({ ...app, categoryName: app.categoryName || names.get(app.categoryId) || null })), categories: sorted, loading: false });
      return state;
    })
    .catch((error) => {
      set({ error, loading: false });
      throw error;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export const invalidateCatalog = () => loadCatalog(true).catch(() => {});
export const resetCatalog = () => set(INITIAL);

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCatalog() {
  const snapshot = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (!state.apps && !state.error) loadCatalog().catch(() => {});
  }, []);
  return useMemo(() => {
    const apps = snapshot.apps || [];
    const counts = new Map();
    for (const app of apps) counts.set(app.categoryId, (counts.get(app.categoryId) || 0) + 1);
    const categories = (snapshot.categories || []).map((c) => ({ ...c, appCount: counts.get(c.id) || 0 }));
    return {
      apps,
      categories,
      appsById: new Map(apps.map((app) => [app.id, app])),
      categoriesById: new Map(categories.map((c) => [c.id, c])),
      loading: !snapshot.apps && !snapshot.error,
      error: snapshot.error,
      reload: invalidateCatalog,
    };
  }, [snapshot]);
}

export function matchApps(apps, query, limit = 8) {
  const words = String(query || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored = [];
  for (const app of apps) {
    const name = (app.name || "").toLowerCase();
    const hay = `${name} ${app.summary || ""} ${app.developerName || ""} ${app.categoryName || ""}`.toLowerCase();
    if (!words.every((word) => hay.includes(word))) continue;
    let score = name === words.join(" ") ? 100 : 0;
    if (name.startsWith(words[0])) score += 40;
    else if (name.split(/\s+/).some((part) => part.startsWith(words[0]))) score += 25;
    else if (name.includes(words[0])) score += 15;
    score += Math.log10((app.githubStars || 0) + 1);
    scored.push([score, app]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(([, app]) => app);
}
