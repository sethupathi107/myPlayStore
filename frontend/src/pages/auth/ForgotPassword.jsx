import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, MailCheck } from "lucide-react";
import { authApi } from "../../api";
import { usePageTitle } from "../../lib/hooks";
import { Button } from "../../components";
import { AuthHead, EmailField, FormError, useAuthSubmit } from "./AuthLayout";

export default function ForgotPassword() {
  usePageTitle("Reset password");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const { error, submitting, onSubmit } = useAuthSubmit(
    async () => setSent((await authApi.forgotPassword(email.trim()))?.message || "If that email has an account, a reset token is on its way."),
    { idleAfter: true }
  );
  if (sent) {
    return (
      <>
        <AuthHead icon={MailCheck} title="Check your inbox">{sent}</AuthHead>
        <div className="auth__form">
          <Button to="/reset-password" variant="primary" size="lg" block>I have a reset token</Button>
          <Button variant="ghost" block onClick={() => setSent("")}>Use a different email</Button>
        </div>
        <p className="auth__switch">
          <Link to="/login" className="link">Back to sign in</Link>
        </p>
      </>
    );
  }
  return (
    <>
      <AuthHead title="Forgot your password?">Enter your account email and we&rsquo;ll send you a reset token.</AuthHead>
      <form className="auth__form" onSubmit={onSubmit}>
        <EmailField value={email} onChange={setEmail} autoFocus />
        <FormError error={error} />
        <Button type="submit" variant="primary" size="lg" block loading={submitting}>
          {submitting ? "Sending…" : "Send reset token"}
        </Button>
      </form>
      <p className="auth__switch">
        <Link to="/login" className="auth__back">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to sign in
        </Link>
      </p>
    </>
  );
}
