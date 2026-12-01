import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { appsApi, errorMessage, installApp } from "../api";
import { useLibrary } from "../lib/library";
import { useToast } from "./ToastContext";

const InstallContext = createContext(null);

export function InstallProvider({ children }) {
  const [pending, setPending] = useState({});
  const inflight = useRef(new Set());
  const toast = useToast();
  const { addInstalled } = useLibrary();
  const track = useCallback(async (app, work) => {
    if (!app?.id || inflight.current.has(app.id)) return;
    inflight.current.add(app.id);
    setPending((prev) => ({ ...prev, [app.id]: { progress: null } }));
    try {
      await work();
    } finally {
      inflight.current.delete(app.id);
      setPending((prev) => {
        const next = { ...prev };
        delete next[app.id];
        return next;
      });
    }
  }, []);
  const install = useCallback(
    (app) =>
      track(app, async () => {
        try {
          const onProgress = (progress) => setPending((prev) => (prev[app.id] ? { ...prev, [app.id]: { progress } } : prev));
          await installApp(app, { onProgress });
          addInstalled(app);
          toast(`${app.name} downloaded`, { tone: "success" });
        } catch (error) {
          toast(errorMessage(error), { tone: "error" });
        }
      }),
    [addInstalled, toast, track]
  );
  const recordGet = useCallback(
    (app) =>
      track(app, async () => {
        addInstalled(app);
        await appsApi.download(app.id).catch(() => {});
      }),
    [addInstalled, track]
  );
  const value = useMemo(() => ({ pending, install, recordGet }), [pending, install, recordGet]);
  return <InstallContext.Provider value={value}>{children}</InstallContext.Provider>;
}

export function useInstall(app) {
  const { pending, install, recordGet } = useContext(InstallContext);
  const working = app?.id ? pending[app.id] : null;
  return { status: working ? "working" : "idle", progress: working?.progress ?? null, install: () => install(app), recordGet: () => recordGet(app) };
}
