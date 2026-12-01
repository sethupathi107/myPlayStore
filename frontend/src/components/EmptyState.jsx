import { CloudOff, Inbox, RotateCw } from "lucide-react";
import { errorMessage } from "../api";
import { Button } from "./Button";

export function EmptyState({ icon: Icon = Inbox, title, children, action, size = "md", as: Title = "h2", className = "", role }) {
  return (
    <div className={`empty-state empty-state--${size} ${className}`} role={role}>
      <div className="empty-state__icon" aria-hidden="true">
        <Icon size={size === "sm" ? 20 : 26} />
      </div>
      {title ? <Title className="empty-state__title">{title}</Title> : null}
      {children ? <p className="empty-state__body">{children}</p> : null}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  );
}

export const ErrorState = ({ error, title, onRetry, size }) => (
  <EmptyState
    icon={CloudOff}
    title={title}
    as="h3"
    size={size}
    className="empty-state--error"
    role="alert"
    action={onRetry ? <Button icon={RotateCw} onClick={onRetry}>Try again</Button> : null}
  >
    {typeof error === "string" ? error : error ? errorMessage(error) : "Please try again in a moment."}
  </EmptyState>
);
