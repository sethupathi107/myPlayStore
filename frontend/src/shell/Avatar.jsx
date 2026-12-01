import { hueOf, initials } from "../lib/format";

export function Avatar({ user, size = 34 }) {
  const label = user?.name || user?.email || "";
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.4), "--avatar-hue": hueOf(label) }} aria-hidden="true">
      {initials(label)}
    </span>
  );
}
