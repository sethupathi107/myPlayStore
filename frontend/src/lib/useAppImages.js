import { useEffect, useState } from "react";
import { imagesApi } from "../api";

const listCache = new Map();
const resolved = new Map();

export function listAppImages(appId) {
  if (!listCache.has(appId)) {
    const drop = (error) => {
      listCache.delete(appId);
      throw error;
    };
    listCache.set(appId, imagesApi.list(appId).catch(drop));
  }
  return listCache.get(appId);
}

export function invalidateAppImages(appId) {
  listCache.delete(appId);
}

export const hasImageUrl = (imageId) => resolved.has(imageId);

export function getImageUrl(appId, imageId) {
  return imagesApi.getObjectUrl(appId, imageId).then((url) => {
    resolved.set(imageId, url);
    return url;
  });
}

export function useAppIcon(appId, iconImageId) {
  const key = appId && iconImageId ? iconImageId : null;
  const cached = () => ({ key, url: key ? resolved.get(key) || null : null, error: false });
  const [state, setState] = useState(cached);
  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    if (!resolved.has(key)) setState({ key, url: null, error: false });
    getImageUrl(appId, key).then(
      (url) => alive && setState({ key, url, error: false }),
      () => alive && setState({ key, url: null, error: true })
    );
    return () => {
      alive = false;
    };
  }, [appId, key]);
  const current = state.key === key ? state : cached();
  return { url: current.url, loading: Boolean(key) && !current.url && !current.error, error: current.error };
}

export function useAppImages(appId, iconImageId, { enabled = true } = {}) {
  const icon = useAppIcon(enabled ? appId : null, iconImageId);
  const [shots, setShots] = useState({ appId, list: null, error: false });
  useEffect(() => {
    if (!appId || !enabled) return undefined;
    let alive = true;
    const patch = (change) => alive && setShots((prev) => ({ ...prev, list: prev.list ? change(prev.list) : null }));
    setShots({ appId, list: null, error: false });
    listAppImages(appId).then(
      (images) => {
        if (!alive) return;
        const ids = (Array.isArray(images) ? images : []).map((image) => image.id).filter((id) => id !== iconImageId);
        setShots({ appId, list: ids.map((id) => ({ id, url: resolved.get(id) || null })), error: false });
        ids.forEach((id) => {
          if (resolved.has(id)) return;
          getImageUrl(appId, id).then(
            (url) => patch((list) => list.map((shot) => (shot.id === id ? { ...shot, url } : shot))),
            () => patch((list) => list.filter((shot) => shot.id !== id))
          );
        });
      },
      () => alive && setShots({ appId, list: [], error: true })
    );
    return () => {
      alive = false;
    };
  }, [appId, iconImageId, enabled]);
  const list = shots.appId === appId ? shots.list : null;
  return { iconUrl: icon.url, screenshots: list || [], loading: Boolean(appId) && list === null, error: shots.appId === appId && shots.error };
}
