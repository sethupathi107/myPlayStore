import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { usePageTitle } from "../../lib/hooks";
import { Button, Field, PasswordInput } from "../../components";
import { AuthHead, EmailField, FormError, useAuthSubmit } from "./AuthLayout";

export default function Signup() {
  usePageTitle("Create account");
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { error, submitting, onSubmit } = useAuthSubmit(
    async () => {
      await signup(name.trim(), email.trim(), password);
      navigate("/", { replace: true });
    },
    { check: () => password.length < 6 && "Password must be at least 6 characters long." }
  );
  return (
    <>
      <AuthHead title="Create your account">Keep a library of the open-source apps you use, and publish your own.</AuthHead>
      <form className="auth__form" onSubmit={onSubmit}>
        <Field label="Name">
          <input
            type="text"
            className="input"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            minLength={2}
            maxLength={100}
            required
            autoFocus
          />
        </Field>
        <EmailField value={email} onChange={setEmail} />
        <Field label="Password" hint="At least 6 characters." error={password.length > 0 && password.length < 6 ? "At least 6 characters." : ""}>
          <PasswordInput
            autoComplete="new-password"
            placeholder="Choose a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            required
          />
        </Field>
        <FormError error={error} />
        <Button type="submit" variant="primary" size="lg" block loading={submitting} iconRight={ArrowRight}>
          {submitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="auth__switch">
        Already have an account? <Link to="/login" className="link">Sign in</Link>
      </p>
    </>
  );
}
