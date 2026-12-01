import { getCategoryMeta } from "../lib/categoryIcons";

export function CategoryGlyph({ name, size = 40, className = "" }) {
  const { Icon, hue } = getCategoryMeta(name);
  return (
    <span className={`category-glyph ${className}`} style={{ width: size, height: size, "--cat-hue": hue }} aria-hidden="true">
      <Icon size={Math.round(size * 0.5)} strokeWidth={1.9} />
    </span>
  );
}
