import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, ChevronRight, Code, Download, Heart, History, KeyRound, Library, LogOut, MonitorSmartphone, ShieldCheck, Trash2 } from "lucide-react";
import { authApi, errorMessage } from "../api";
import { Button, ConfirmDialog, Field, PageHeader, PasswordInput, Skeleton } from "../components";
import { useAuth } from "../context/AuthContext";
import { useMotion } from "../context/MotionContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { resetCatalog, useCatalog } from "../lib/catalog";
import { useLibrary } from "../lib/library";
import { formatCount, pluralize } from "../lib/format";
import { useMediaQuery, usePageTitle } from "../lib/hooks";
import { Avatar } from "../shell/Avatar";
import { ClearHistoryButton } from "../features/library/ClearHistoryButton";
import "../features/library/library.css";

export default function Account() {
  usePageTitle("Account");
  const { user } = useAuth();
  const { apps, loading } = useCatalog();
  const published = useMemo(() => apps.filter((app) => user && app.userId === user.id).length, [apps, user]);
  return (
    <div className="container page acct">
      <PageHeader title="Account settings" subtitle="Your profile, sign-in security and how hommer behaves on this device." />
      <div className="acct-layout">
        <ProfileCard published={loading ? null : published} />
        <div className="acct-main">
          <Preferences />
          <PasswordCard />
          <SessionsCard />
          <DeleteCard published={published} />
        </div>
      </div>
    </div>
  );
}

function Card({ id, icon: Icon, title, description, danger, children }) {
  return (
    <section className={`acct-card ${danger ? "acct-card--danger" : ""}`} aria-labelledby={`${id}-title`}>
      <header className="acct-card__head">
        <span className="acct-card__icon" aria-hidden="true"><Icon size={18} /></span>
        <div className="acct-card__titles">
          <h2 id={`${id}-title`} className="acct-card__title">{title}</h2>
          <p className="acct-card__desc">{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}

function ProfileCard({ published }) {
  const { user, isAdmin } = useAuth();
  const { installed, wishlist, recent } = useLibrary();
  const stats = [
    ["Downloads", installed.length, "/library?tab=downloads", Download],
    ["Wishlist", wishlist.length, "/library?tab=wishlist", Heart],
    ["Viewed", recent.length, "/library?tab=recent", History],
    ["Published", published, "/developer", Code],
  ];
  const links = [
    ["/library", Library, "Library"],
    ["/developer", Code, "Your published apps"],
    ...(isAdmin ? [["/admin", ShieldCheck, "Admin console"]] : []),
  ];
  return (
    <aside className="acct-profile" aria-label="Profile">
      <div className="acct-profile__who">
        <Avatar user={user} size={72} />
        <div className="acct-profile__text">
          <p className="acct-profile__email" title={user?.email}>{user?.email}</p>
          <span className={`acct-role ${isAdmin ? "is-admin" : ""}`}>
            {isAdmin ? <ShieldCheck size={13} aria-hidden="true" /> : null}
            {isAdmin ? "Administrator" : "Member"}
          </span>
        </div>
      </div>
      <ul role="list" className="acct-stats">
        {stats.map(([label, value, to, Icon]) => (
          <li key={label}>
            <Link to={to} className="acct-stat">
              <Icon size={16} aria-hidden="true" className="acct-stat__icon" />
              {value == null ? <Skeleton width={28} height={22} /> : <span className="acct-stat__value tabular">{formatCount(value)}</span>}
              <span className="acct-stat__label">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <nav className="acct-links" aria-label="Your spaces">
        {links.map(([to, Icon, label]) => (
          <Link key={to} to={to} className="acct-link">
            <Icon size={17} aria-hidden="true" />
            {label}
            <ChevronRight size={16} aria-hidden="true" className="acct-link__chev" />
          </Link>
        ))}
      </nav>
      <p className="acct-profile__note">Your library, wishlist and history are stored on this device only.</p>
    </aside>
  );
}

function Preferences() {
  const { motion, setMotion } = useMotion();
  const { theme, setTheme, resolved } = useTheme();
  const systemReduces = useMediaQuery("(prefers-reduced-motion: reduce)");
  const { recent } = useLibrary();
  const on = motion === "reduce";
  return (
    <Card id="acct-prefs" icon={MonitorSmartphone} title="Preferences" description="Saved in this browser.">
      <div className="acct-rows">
        <div className="acct-row">
          <div className="acct-row__text">
            <label className="acct-row__label" htmlFor="acct-theme">Theme</label>
            <p className="acct-row__hint" id="acct-theme-hint">
              {theme === "system" ? `Follows your device setting (${resolved} right now).` : `Always ${theme} in this browser.`}
            </p>
          </div>
          <select id="acct-theme" className="select acct-select" aria-describedby="acct-theme-hint" value={theme} onChange={(event) => setTheme(event.target.value)}>
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
        <div className="acct-row">
          <div className="acct-row__text">
            <span className="acct-row__label" id="acct-motion-label">Reduce motion</span>
            <p className="acct-row__hint" id="acct-motion-hint">
              Turns off the background glow drift, card lifts and screen transitions.{" "}
              {on
                ? "On for hommer, whatever your device says."
                : `Off: hommer follows your device setting (${systemReduces ? "motion reduced" : "motion on"}).`}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-labelledby="acct-motion-label"
            aria-describedby="acct-motion-hint"
            className="acct-switch"
            onClick={() => setMotion(on ? "system" : "reduce")}
          >
            <span className="acct-switch__thumb" />
          </button>
        </div>
        <div className="acct-row">
          <div className="acct-row__text">
            <span className="acct-row__label">Browsing history</span>
            <p className="acct-row__hint">
              {recent.length
                ? `${pluralize(recent.length, "app")} in Recently viewed. Used for “Because you viewed” picks on Discover.`
                : "Nothing in Recently viewed right now."}
            </p>
          </div>
          <ClearHistoryButton />
        </div>
        <div className="acct-row">
          <div className="acct-row__text">
            <span className="acct-row__label">API monitor</span>
            <p className="acct-row__hint">Live calls, errors and response times for every API route on the server.</p>
          </div>
          <Button size="sm" icon={Activity} to="/monitor">Open monitor</Button>
        </div>
      </div>
    </Card>
  );
}

const EMPTY_FORM = { current: "", next: "", confirm: "" };

function PasswordCard() {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({});
  const set = (key) => (event) => {
    setForm((f) => ({ ...f, [key]: event.target.value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  async function submit(event) {
    event.preventDefault();
    const next = {};
    if (!form.current) next.current = "Enter your current password.";
    if (form.next.length < 6) next.next = "Use at least 6 characters.";
    else if (form.next === form.current) next.next = "Pick a password different from your current one.";
    if (!next.next && form.confirm !== form.next) next.confirm = "Passwords don’t match.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setStatus({ busy: true });
    try {
      await authApi.changePassword(form.current, form.next);
      setForm(EMPTY_FORM);
      setStatus({ done: true });
      toast("Password updated", { tone: "success" });
    } catch (err) {
      if (err?.response?.status === 401) {
        setErrors({ current: errorMessage(err) });
        setStatus({});
      } else setStatus({ error: errorMessage(err) });
    }
  }
  const field = (label, key, autoComplete, hint) => (
    <Field label={label} error={errors[key]} hint={hint}>
      <PasswordInput autoComplete={autoComplete} value={form[key]} onChange={set(key)} />
    </Field>
  );
  return (
    <Card id="acct-password" icon={KeyRound} title="Change password" description="Other devices stay signed in. Use “Sign out everywhere” below to end them.">
      <form className="acct-form" onSubmit={submit} noValidate>
        <input type="text" name="username" autoComplete="username" value={user?.email || ""} readOnly hidden />
        {field("Current password", "current", "current-password")}
        <div className="acct-form__pair">
          {field("New password", "next", "new-password", "At least 6 characters.")}
          {field("Confirm new password", "confirm", "new-password")}
        </div>
        {status.error ? <p className="form-error" role="alert">{status.error}</p> : null}
        {status.done ? <p className="form-success" role="status">Your password was changed. Use it next time you sign in.</p> : null}
        <div className="acct-form__actions">
          <Button type="submit" variant="primary" loading={!!status.busy}>Update password</Button>
        </div>
      </form>
    </Card>
  );
}

function useLeave() {
  const navigate = useNavigate();
  const toast = useToast();
  return (to, message, options) => {
    resetCatalog();
    navigate(to, { replace: true });
    toast(message, options);
  };
}

function SessionsCard() {
  const { logout, logoutAll } = useAuth();
  const leave = useLeave();
  const [confirming, setConfirming] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  return (
    <Card id="acct-sessions" icon={LogOut} title="Sessions" description="You’re signed in on this device. Signing out everywhere also ends sessions on other phones and browsers.">
      <div className="acct-actions">
        <Button
          icon={LogOut}
          loading={signingOut}
          onClick={async () => {
            setSigningOut(true);
            await logout();
            leave("/login", "You’ve been signed out");
          }}
        >
          Sign out
        </Button>
        <Button icon={MonitorSmartphone} onClick={() => setConfirming(true)}>Sign out everywhere</Button>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Sign out everywhere?"
        message="Every session for your account ends, including this one. You’ll need your password to sign in again on each device."
        confirmLabel="Sign out everywhere"
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          await logoutAll();
          leave("/login", "Signed out on all devices", { tone: "success" });
        }}
      />
    </Card>
  );
}

function DeleteCard({ published }) {
  const { user, logout } = useAuth();
  const leave = useLeave();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const what = published ? `your account and ${pluralize(published, "published app")} (with their images)` : "your account";
  return (
    <Card id="acct-delete" icon={Trash2} danger title="Delete account" description={`Permanently deletes ${what}. This can’t be undone.`}>
      <div className="acct-actions">
        <Button variant="danger" icon={Trash2} onClick={() => setOpen(true)}>Delete account…</Button>
      </div>
      <ConfirmDialog
        open={open}
        title="Delete your account?"
        message={`This permanently deletes ${what}. You can’t undo it.`}
        confirmLabel="Delete account"
        tone="danger"
        confirmDisabled={!password}
        onCancel={() => {
          setOpen(false);
          setPassword("");
        }}
        onConfirm={async () => {
          await authApi.deleteAccount(password);
          try {
            localStorage.removeItem(`hommer:library:${user.id}`);
            localStorage.removeItem(`hommer:notifications-seen:${user.id}`);
          } catch {}
          await logout();
          leave("/signup", "Your account has been deleted");
        }}
      >
        <Field label="Enter your password to confirm">
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </Card>
  );
}
