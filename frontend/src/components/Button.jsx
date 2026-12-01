import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { Spinner } from "./Spinner";

const cx = (...parts) => parts.filter(Boolean).join(" ");

export const Button = forwardRef(function Button(
  { variant = "secondary", size = "md", icon: Icon, iconRight: IconRight, loading = false, block = false, to, className, children, type = "button", disabled, ...rest },
  ref
) {
  const Tag = to ? Link : "button";
  const iconSize = size === "sm" ? 15 : size === "lg" ? 19 : 17;
  return (
    <Tag
      ref={ref}
      {...(to ? { to } : { type, disabled: disabled || loading, "aria-busy": loading || undefined })}
      className={cx("btn", `btn--${variant}`, `btn--${size}`, block && "btn--block", loading && "is-loading", className)}
      {...rest}
    >
      {loading ? <Spinner size={iconSize} /> : Icon ? <Icon size={iconSize} aria-hidden="true" /> : null}
      {children != null && <span className="btn__label">{children}</span>}
      {IconRight && !loading ? <IconRight size={iconSize} aria-hidden="true" /> : null}
    </Tag>
  );
});

export const IconButton = forwardRef(function IconButton({ icon: Icon, label, variant = "ghost", size = "md", badge, to, className, type = "button", ...rest }, ref) {
  const Tag = to ? Link : "button";
  return (
    <Tag ref={ref} {...(to ? { to } : { type })} className={cx("icon-btn", `icon-btn--${variant}`, `icon-btn--${size}`, className)} aria-label={label} title={label} {...rest}>
      <Icon size={size === "sm" ? 16 : size === "lg" ? 22 : 19} aria-hidden="true" />
      {badge ? <span className="icon-btn__badge" aria-hidden="true">{badge > 9 ? "9+" : badge}</span> : null}
    </Tag>
  );
});
