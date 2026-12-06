import { useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { CircleAlert, Download, GitBranch, HeartHandshake } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { errorMessage } from "../../api";
import { Brand } from "../../shell/Brand";
import { Field } from "../../components";
import "./auth.css";

const FACTS = [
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
          <p className="auth__headline">A store for open-source Android apps, with the source one tap away.</p>
          <ul role="list" className="auth__facts">
            {FACTS.map(([Icon, text]) => (
              <li key={text}>
                <Icon size={18} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>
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
    <h1 className="auth__title">
      {Icon ? <Icon size={24} className="auth__title-icon" aria-hidden="true" /> : null}
      {title}
    </h1>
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
