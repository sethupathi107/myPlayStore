import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { usePageTitle } from "../../lib/hooks";
import { Button, Field, PasswordInput } from "../../components";
import { AuthHead, EmailField, FormError, useAuthSubmit } from "./AuthLayout";

export default function Login() {
  usePageTitle("Sign in");
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { error, submitting, onSubmit } = useAuthSubmit(async () => {
    await login(email.trim(), password);
    const from = location.state?.from;
    navigate(from ? `${from.pathname}${from.search || ""}` : "/", { replace: true });
  });
  return (
    <>
      <AuthHead title="Welcome back">Sign in to pick up your library where you left it.</AuthHead>
      <form className="auth__form" onSubmit={onSubmit}>
        <EmailField value={email} onChange={setEmail} autoFocus />
        <Field label="Password" trailing={<Link to="/forgot-password" className="auth__inline-link">Forgot password?</Link>}>
          <PasswordInput
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        <FormError error={error} />
        <Button type="submit" variant="primary" size="lg" block loading={submitting} iconRight={ArrowRight}>
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="auth__switch">
        New to hommer? <Link to="/signup" className="link">Create an account</Link>
      </p>
    </>
  );
}
