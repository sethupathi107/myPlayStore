export const Skeleton = ({ width = "100%", height = 14, radius = "sm", className = "", style }) => (
  <span className={`skeleton skeleton--${radius} ${className}`} style={{ width, height, ...style }} aria-hidden="true" />
);

export const SkeletonText = ({ lines, className = "" }) => (
  <span className={`skeleton-text ${className}`} aria-hidden="true">
    {Array.from({ length: lines }, (_, i) => <Skeleton key={i} height={12} width={i === lines - 1 && lines > 1 ? "62%" : "100%"} />)}
  </span>
);

export function AppCardSkeleton({ variant = "row" }) {
  const tile = variant === "tile";
  return (
    <div className={`app-card app-card--${variant} is-skeleton`} aria-hidden="true">
      <Skeleton width={tile ? 72 : 56} height={tile ? 72 : 56} radius="icon" />
      <div className="app-card__body">
        <Skeleton height={14} width={tile ? "80%" : "58%"} />
        <Skeleton height={12} width={tile ? "55%" : "86%"} />
      </div>
    </div>
  );
}

export const LoadingRegion = ({ label = "Loading", children, className }) => (
  <div className={className} role="status" aria-live="polite" aria-busy="true">
    <span className="visually-hidden">{label}</span>
    {children}
  </div>
);
