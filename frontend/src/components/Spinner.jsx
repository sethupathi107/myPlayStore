export const Spinner = ({ size = 18, label }) => (
  <span className="spinner" style={{ width: size, height: size }} role={label ? "status" : undefined} aria-label={label} aria-hidden={label ? undefined : "true"} />
);
