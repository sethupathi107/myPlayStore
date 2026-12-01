import { Heart } from "lucide-react";
import { useLibrary } from "../lib/library";
import { useToast } from "../context/ToastContext";

export function WishlistButton({ app, size = "md", withLabel = false }) {
  const { isWishlisted, toggleWishlist } = useLibrary();
  const toast = useToast();
  const on = isWishlisted(app.id);
  function onClick() {
    const added = toggleWishlist(app);
    toast(added ? `${app.name} saved to your wishlist` : `${app.name} removed from your wishlist`, {
      tone: added ? "success" : "info",
      action: added ? { label: "View", href: "/library?tab=wishlist" } : undefined,
    });
  }
  return (
    <button
      type="button"
      className={`${withLabel ? `btn btn--secondary btn--${size}` : `icon-btn icon-btn--secondary icon-btn--${size}`} wishlist-btn ${on ? "is-on" : ""}`}
      aria-pressed={on}
      aria-label={withLabel ? undefined : on ? `Remove ${app.name} from wishlist` : `Save ${app.name} to wishlist`}
      title={on ? "Remove from wishlist" : "Save to wishlist"}
      onClick={onClick}
    >
      <Heart size={size === "sm" ? 16 : size === "lg" ? 21 : 18} aria-hidden="true" fill={on ? "currentColor" : "none"} />
      {withLabel ? <span className="btn__label">{on ? "Saved" : "Wishlist"}</span> : null}
    </button>
  );
}
