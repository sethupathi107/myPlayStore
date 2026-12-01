import { useId } from "react";
import { Link } from "react-router-dom";

export function Brand({ size = "md" }) {
  const id = `mark-${useId().replace(/:/g, "")}`;
  const mark = size === "lg" ? 36 : 30;
  return (
    <Link to="/" className={`brand brand--${size}`} aria-label="hommer home">
      <svg className="brand__mark" width={mark} height={mark} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: "var(--brand-1)" }} />
            <stop offset="0.55" style={{ stopColor: "var(--brand-2)" }} />
            <stop offset="1" style={{ stopColor: "var(--brand-3)" }} />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9.5" fill={`url(#${id})`} />
        <path
          d="M11 7.5v17M11 17.2c0-3.3 2-5.2 4.9-5.2 3.1 0 5.1 2 5.1 5.4v7.1"
          fill="none"
          style={{ stroke: "var(--brand-ink)" }}
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="brand__word" aria-hidden="true">hommer</span>
    </Link>
  );
}
