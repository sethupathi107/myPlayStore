export function Stat({ value, label, icon: Icon, hint, variant = "inline", className = "" }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className={`stat stat--${variant} ${className}`}>
      <div className="stat__value">
        {Icon ? <Icon size={variant === "card" ? 18 : 15} aria-hidden="true" className="stat__icon" /> : null}
        <span className="tabular">{value}</span>
      </div>
      {label ? <div className="stat__label">{label}</div> : null}
      {hint ? <div className="stat__hint">{hint}</div> : null}
    </div>
  );
}
