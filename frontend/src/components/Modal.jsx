import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { IconButton } from "./Button";

export function Modal({ open, onClose, title, description, children, footer, size = "md", variant = "center", hideClose = false, className = "", initialFocusRef, labelledBy }) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      initialFocusRef?.current?.focus();
    } else if (!open && dialog.open) dialog.close();
  }, [open, initialFocusRef]);
  useEffect(() => () => ref.current?.open && ref.current.close(), []);
  return (
    <dialog
      ref={ref}
      className={`modal modal--${size} modal--${variant} ${className}`}
      aria-labelledby={labelledBy || (title ? titleId : undefined)}
      aria-describedby={description ? descId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onMouseDown={(event) => event.target === ref.current && onClose?.()}
    >
      {open ? (
        <div className="modal__panel">
          {title || !hideClose ? (
            <div className="modal__head">
              <div className="modal__titles">
                {title ? <h2 id={titleId} className="modal__title">{title}</h2> : null}
                {description ? <p id={descId} className="modal__desc">{description}</p> : null}
              </div>
              {!hideClose ? <IconButton icon={X} label="Close" size="sm" onClick={onClose} /> : null}
            </div>
          ) : null}
          <div className="modal__body">{children}</div>
          {footer ? <div className="modal__foot">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}
