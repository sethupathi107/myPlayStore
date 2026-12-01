import { useEffect, useRef } from "react";

export function Popover({ open, onClose, label, width = 320, role = "dialog", returnFocusRef, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      const anchor = ref.current?.closest(".popover-anchor") || ref.current;
      if (anchor && !anchor.contains(event.target)) onClose?.();
    }
    function onKeyDown(event) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose?.();
      returnFocusRef?.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, returnFocusRef]);
  if (!open) return null;
  return (
    <div ref={ref} role={role} aria-label={label} className="popover glass popover--end" style={{ "--popover-w": `${width}px` }}>
      {children}
    </div>
  );
}
