import { Children, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton, SectionHeader } from "../../components";
import { prefersReducedMotion } from "../../context/MotionContext";

export function useRail(deps) {
  const ref = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    [el, ...el.children].forEach((node) => observer.observe(node));
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  const page = (direction) => {
    const el = ref.current;
    if (!el || (direction < 0 ? edges.start : edges.end)) return;
    const inset = parseFloat(getComputedStyle(el).paddingLeft) || 0;
    el.scrollBy({ left: direction * (el.clientWidth - 2 * inset) * 0.9, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  };
  const arrows = (className, back, forward) =>
    edges.start && edges.end ? null : (
      <div className={className}>
        <IconButton icon={ChevronLeft} label={back} size="sm" variant="secondary" aria-disabled={edges.start || undefined} onClick={() => page(-1)} />
        <IconButton icon={ChevronRight} label={forward} size="sm" variant="secondary" aria-disabled={edges.end || undefined} onClick={() => page(1)} />
      </div>
    );
  return { ref, edges, arrows };
}

export function Shelf({ id, title, subtitle, action, itemWidth, className = "", children }) {
  const rail = useRail([Children.count(children)]);
  return (
    <section className={`discover-shelf ${className}`} aria-labelledby={id}>
      <SectionHeader id={id} title={title} subtitle={subtitle} action={action}>
        {rail.arrows("discover-shelf__nav", "Scroll back", "Scroll forward")}
      </SectionHeader>
      <div
        ref={rail.ref}
        className="rail discover-shelf__rail"
        data-more-before={!rail.edges.start || undefined}
        data-more-after={!rail.edges.end || undefined}
        style={{ "--rail-item": itemWidth }}
      >
        {children}
      </div>
    </section>
  );
}
