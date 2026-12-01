import { useMemo, useSyncExternalStore } from "react";
import { useAuth } from "../context/AuthContext";

const PREFIX = "hommer:library:";
const LISTS = ["installed", "wishlist", "recent"];
const KEEP = ["id", "name", "summary", "iconImageId", "developerName", "categoryId", "categoryName", "sourceUrl", "version", "githubStars", "releasedAt", "applicationURL", "license"];
const EMPTY = Object.freeze({ installed: [], wishlist: [], recent: [] });
const cache = new Map();
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

function read(userId) {
  if (!userId) return EMPTY;
  if (!cache.has(userId)) {
    let state = EMPTY;
    try {
      const parsed = JSON.parse(localStorage.getItem(PREFIX + userId) || "null");
      if (parsed) state = Object.fromEntries(LISTS.map((key) => [key, Array.isArray(parsed[key]) ? parsed[key] : []]));
    } catch {
    }
    cache.set(userId, state);
  }
  return cache.get(userId);
}

function update(userId, key, change) {
  if (!userId) return;
  const state = read(userId);
  const next = { ...state, [key]: change(state[key]) };
  cache.set(userId, next);
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(next));
  } catch {
  }
  notify();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

window.addEventListener("storage", (event) => {
  if (event.key === null || event.key.startsWith(PREFIX)) {
    cache.clear();
    notify();
  }
});

const withoutId = (list, id) => list.filter((item) => item.id !== id);
const entry = (app) => ({ ...Object.fromEntries(KEEP.filter((key) => app?.[key] != null).map((key) => [key, app[key]])), at: new Date().toISOString() });

export function useLibrary() {
  const { user } = useAuth();
  const userId = user?.id;
  const state = useSyncExternalStore(subscribe, () => read(userId));
  return useMemo(() => {
    const installedIds = new Set(state.installed.map((item) => item.id));
    const wishlistIds = new Set(state.wishlist.map((item) => item.id));
    return {
      ...state,
      isInstalled: (appId) => installedIds.has(appId),
      isWishlisted: (appId) => wishlistIds.has(appId),
      addInstalled: (app) => update(userId, "installed", (list) => [entry(app), ...withoutId(list, app.id)]),
      removeInstalled: (appId) => update(userId, "installed", (list) => withoutId(list, appId)),
      toggleWishlist: (app) => {
        const has = read(userId).wishlist.some((item) => item.id === app.id);
        update(userId, "wishlist", (list) => (has ? withoutId(list, app.id) : [entry(app), ...list]));
        return !has;
      },
      recordView: (app) => {
        if (read(userId).recent[0]?.id !== app.id) update(userId, "recent", (list) => [entry(app), ...withoutId(list, app.id)].slice(0, 24));
      },
      removeRecent: (appId) => update(userId, "recent", (list) => withoutId(list, appId)),
      clearRecent: () => update(userId, "recent", () => []),
    };
  }, [state, userId]);
}
