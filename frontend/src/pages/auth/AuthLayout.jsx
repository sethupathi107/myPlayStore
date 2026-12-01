import { useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { CircleAlert, Download, GitBranch, HeartHandshake } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { errorMessage } from "../../api";
import { Brand } from "../../shell/Brand";
import { CategoryGlyph, Field } from "../../components";
import "./auth.css";

const SHOWCASE = [
  "Communication", "Maps & Navigation", "Photography", "Music & Audio", "Security & Privacy", "Productivity",
  "Education", "Games", "Video", "Developer Tools", "Health & Fitness", "Finance",
];

const PROMISES = [
  [GitBranch, "Every catalog listing links to its source code and license."],
  [Download, "For catalog apps, Get opens the project's own latest release on GitHub."],
  [HeartHandshake, "Apps are credited to the people who build them."],
];

export function AuthLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (user && (pathname === "/login" || pathname === "/signup")) return <Navigate to="/" replace />;
  return (
    <div className="auth">
      <aside className="auth__showcase" aria-label="About hommer">
        <Brand size="lg" />
        <div className="auth__pitch">
          <span className="eyebrow">Open-source Android apps</span>
          <p className="auth__headline">
            Great apps,
            <br />
            straight from <em>their source</em>.
          </p>
          <p className="auth__lede">
            hommer gathers real open-source Android apps in one calm, fast store — with the code, license and
            authors always one tap away.
          </p>
        </div>
        <div className="auth__device" aria-hidden="true">
          <div className="auth__device-screen">
            <div className="auth__device-bar">
              <span />
              <span />
            </div>
            <div className="auth__device-grid">
              {SHOWCASE.map((name) => (
                <span key={name} className="auth__device-app">
                  <CategoryGlyph name={name} size={46} />
                  <span>{name.split(/ & | /)[0]}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
        <ul role="list" className="auth__promises">
          {PROMISES.map(([Icon, text]) => (
            <li key={text}>
              <span className="auth__promise-icon">
                <Icon size={16} aria-hidden="true" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </aside>
      <main className="auth__main">
        <div className="auth__mobile-brand">
          <Brand size="lg" />
        </div>
        <div className="auth__card">
          <Outlet />
        </div>
        <p className="auth__legal">
          Catalog apps are independent open-source projects, credited to their authors. hommer is not affiliated with
          them.
        </p>
      </main>
    </div>
  );
}

export const AuthHead = ({ icon: Icon, title, children }) => (
  <div className="auth__head">
    {Icon ? (
      <span className="auth__badge" aria-hidden="true">
        <Icon size={22} />
      </span>
    ) : null}
    <h1 className="auth__title">{title}</h1>
    <p className="auth__subtitle" role={Icon ? "status" : undefined}>{children}</p>
  </div>
);

export const FormError = ({ error }) =>
  error ? (
    <p className="form-error" role="alert">
      <CircleAlert size={16} aria-hidden="true" />
      {error}
    </p>
  ) : null;

export const EmailField = ({ value, onChange, autoFocus }) => (
  <Field label="Email">
    <input
      type="email"
      className="input"
      autoComplete="email"
      placeholder="you@example.com"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required
      autoFocus={autoFocus}
    />
  </Field>
);

export function useAuthSubmit(work, { check, idleAfter } = {}) {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  async function onSubmit(event) {
    event.preventDefault();
    const problem = check?.() || "";
    setError(problem);
    if (problem) return;
    setSubmitting(true);
    try {
      await work();
      if (idleAfter) setSubmitting(false);
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  }
  return { error, submitting, onSubmit };
}
