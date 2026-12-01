import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CircleCheck } from "lucide-react";
import { authApi } from "../../api";
import { usePageTitle } from "../../lib/hooks";
import { Button, Field, PasswordInput } from "../../components";
import { AuthHead, FormError, useAuthSubmit } from "./AuthLayout";

export default function ResetPassword() {
  usePageTitle("Choose a new password");
  const [params] = useSearchParams();
  const [resetToken, setResetToken] = useState(params.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [done, setDone] = useState(false);
  const { error, submitting, onSubmit } = useAuthSubmit(
    async () => {
      await authApi.resetPassword(resetToken.trim(), newPassword);
      setDone(true);
    },
    { check: () => newPassword.length < 6 && "Password must be at least 6 characters long.", idleAfter: true }
  );
  if (done) {
    return (
      <>
        <AuthHead icon={CircleCheck} title="Password updated">Your new password is set. Sign in with it to continue.</AuthHead>
        <div className="auth__form">
          <Button to="/login" variant="primary" size="lg" block>Sign in</Button>
        </div>
      </>
    );
  }
  return (
    <>
      <AuthHead title="Choose a new password">Paste the reset token from your email, then pick a new password.</AuthHead>
      <form className="auth__form" onSubmit={onSubmit}>
        <Field label="Reset token">
          <input
            type="text"
            className="input mono"
            autoComplete="one-time-code"
            placeholder="Paste the token from your email"
            value={resetToken}
            onChange={(e) => setResetToken(e.target.value)}
            required
            autoFocus={!resetToken}
            spellCheck="false"
          />
        </Field>
        <Field label="New password" hint="At least 6 characters.">
          <PasswordInput
            autoComplete="new-password"
            placeholder="Choose a new password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={6}
            required
          />
        </Field>
        <FormError error={error} />
        <Button type="submit" variant="primary" size="lg" block loading={submitting}>
          {submitting ? "Updating…" : "Update password"}
        </Button>
      </form>
      <p className="auth__switch">
        <Link to="/forgot-password" className="auth__back">
          <ArrowLeft size={15} aria-hidden="true" />
          Need a new token?
        </Link>
      </p>
    </>
  );
}
