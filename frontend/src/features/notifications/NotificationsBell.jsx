import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpCircle, Bell, BellOff, CheckCheck, Download, Library, Rocket } from "lucide-react";
import { IconButton } from "../../components/Button";
import { Popover } from "../../components/Popover";
import { AppIcon } from "../../components/AppIcon";
import { useAuth } from "../../context/AuthContext";
import { useCatalog } from "../../lib/catalog";
import { useLibrary } from "../../lib/library";
import { daysSince, formatRelative } from "../../lib/format";
import { readJSON, writeJSON } from "../../lib/hooks";
import "./notifications.css";

const VERSION = /^v?\d+(\.\d+)+([-+.][\w.]+)?$/i;
const KIND_ICON = { release: ArrowUpCircle, install: Download, published: Rocket };

function readSeen(key, userId) {
  const seen = readJSON(key, null);
  if (typeof seen === "number") return seen;
  const baseline = Date.now() - 3 * 86_400_000;
  if (userId) writeJSON(key, baseline);
  return baseline;
}

export function NotificationsBell() {
  const { user } = useAuth();
  const { apps } = useCatalog();
  const { installed, wishlist } = useLibrary();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const titleRef = useRef(null);
  const seenKey = `hommer:notifications-seen:${user?.id}`;
  const readKey = `hommer:notifications-read:${user?.id}`;
  const [seenAt, setSeenAt] = useState(() => readSeen(seenKey, user?.id));
  const [readIds, setReadIds] = useState(() => new Set(readJSON(readKey, [])));
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const sync = (event) => {
      if (!event || event.key === seenKey) setSeenAt(readSeen(seenKey, user?.id));
      if (!event || event.key === readKey) setReadIds(new Set(readJSON(readKey, [])));
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [seenKey, readKey, user?.id]);
  const items = useMemo(() => {
    const following = new Set([...installed, ...wishlist].map((entry) => entry.id));
    const released = apps
      .filter((app) => {
        const days = following.has(app.id) ? daysSince(app.releasedAt) : null;
        return days !== null && days >= 0 && days <= 14;
      })
      .map((app) => ({
        id: `release-${app.id}-${app.version || ""}`,
        kind: "release",
        at: app.releasedAt,
        app,
        title: <><strong>{app.name}</strong> released a new version</>,
        detail: VERSION.test(app.version || "") ? `Version ${app.version.replace(/^v/i, "")}` : null,
      }));
    const installs = installed.slice(0, 8).map((entry) => ({
      id: `install-${entry.id}-${entry.at}`,
      kind: "install",
      at: entry.at,
      app: entry,
      title: <>You got <strong>{entry.name}</strong></>,
    }));
    const published = apps
      .filter((app) => user && app.userId === user.id)
      .map((app) => ({
        id: `published-${app.id}`,
        kind: "published",
        at: app.createdAt,
        app,
        title: <>Your app <strong>{app.name}</strong> is live on hommer</>,
      }));
    return [...released, ...installs, ...published]
      .filter((item) => item.at)
      .sort((a, b) => new Date(b.at) - new Date(a.at))
      .slice(0, 30)
      .map((item) => ({ ...item, unread: new Date(item.at).getTime() > seenAt && !readIds.has(item.id) }));
  }, [apps, installed, wishlist, user, seenAt, readIds]);
  const fresh = items.filter((item) => item.unread);
  function markRead(id) {
    if (readIds.has(id)) return;
    const next = [...readIds, id].slice(-200);
    setReadIds(new Set(next));
    writeJSON(readKey, next);
  }
  function markAllRead() {
    const now = Date.now();
    setSeenAt(now);
    writeJSON(seenKey, now);
    setReadIds(new Set());
    writeJSON(readKey, []);
    requestAnimationFrame(() => titleRef.current?.focus());
  }
  const group = (label, list) =>
    list.length ? (
      <section aria-label={label}>
        <h3 className="notif__group-title">{label}</h3>
        <ul role="list">
          {list.map((item) => {
            const KindIcon = KIND_ICON[item.kind];
            return (
              <li key={item.id}>
                <Link
                  to={`/apps/${item.app.id}`}
                  className={`notif__item ${item.unread ? "is-unread" : ""}`}
                  onClick={() => {
                    markRead(item.id);
                    close();
                  }}
                >
                  <span className="notif__icon">
                    <AppIcon app={item.app} size={40} />
                    <span className={`notif__kind notif__kind--${item.kind}`} aria-hidden="true">
                      <KindIcon size={11} strokeWidth={2.5} />
                    </span>
                  </span>
                  <span className="notif__text">
                    <span className="notif__line">{item.title}</span>
                    <span className="notif__time">
                      {item.detail ? `${item.detail} · ` : null}
                      {formatRelative(item.at)}
                    </span>
                  </span>
                  {item.unread ? <span className="notif__dot" role="img" aria-label="Unread" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ) : null;
  return (
    <div className="popover-anchor">
      <IconButton
        ref={buttonRef}
        icon={Bell}
        label={fresh.length ? `Notifications, ${fresh.length} unread` : "Notifications"}
        badge={fresh.length}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      />
      <Popover open={open} onClose={close} label="Notifications" width={392} returnFocusRef={buttonRef}>
        <div className="notif">
          <div className="notif__head">
            <div className="notif__heading">
              <h2 className="notif__title" ref={titleRef} tabIndex={-1}>Notifications</h2>
              <span className="notif__sub">{fresh.length ? `${fresh.length} new` : "You’re up to date"}</span>
            </div>
            {fresh.length ? (
              <button type="button" className="notif__mark" onClick={markAllRead}>
                <CheckCheck size={15} aria-hidden="true" />
                Mark all read
              </button>
            ) : null}
          </div>
          {items.length === 0 ? (
            <div className="notif__empty">
              <BellOff size={22} aria-hidden="true" />
              <p>You&rsquo;re all caught up</p>
              <span>New versions of apps you’ve downloaded or wishlisted show up here.</span>
            </div>
          ) : (
            <div className="notif__body">
              {group("New", fresh)}
              {group("Earlier", items.filter((item) => !item.unread))}
            </div>
          )}
          <Link to="/library?tab=downloads" className="notif__foot" onClick={close}>
            <Library size={15} aria-hidden="true" />
            Go to your library
          </Link>
        </div>
      </Popover>
    </div>
  );
}
