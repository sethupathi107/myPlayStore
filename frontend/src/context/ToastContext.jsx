import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

const ToastContext = createContext(null);
const ICONS = { success: CircleCheck, error: CircleAlert, info: Info };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);
  const viewport = useRef(null);
  const dismiss = useCallback((id) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);
  const toast = useCallback(
    (message, options = {}) => {
      const id = ++idRef.current;
      setToasts((current) => [...current.slice(-3), { id, message, tone: options.tone || "info", action: options.action }]);
      setTimeout(() => dismiss(id), options.duration || 4200);
      return id;
    },
    [dismiss]
  );
  useEffect(() => {
    const node = viewport.current;
    if (!node?.showPopover) return;
    try {
      if (node.matches(":popover-open")) node.hidePopover();
      if (toasts.length) node.showPopover();
    } catch {
    }
  }, [toasts]);
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div ref={viewport} popover="manual" className="toast-viewport" aria-live="polite" aria-relevant="additions">
        {toasts.map(({ id, message, tone, action }) => {
          const Icon = ICONS[tone] || Info;
          return (
            <div key={id} className={`toast glass toast--${tone}`} role={tone === "error" ? "alert" : "status"}>
              <Icon size={18} aria-hidden="true" className="toast__icon" />
              <span className="toast__message">{message}</span>
              {action ? <ToastAction action={action} onDone={() => dismiss(id)} /> : null}
              <button type="button" className="toast__close" aria-label="Dismiss" onClick={() => dismiss(id)}>
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

function ToastAction({ action, onDone }) {
  if (action.href && /^https?:/i.test(action.href)) {
    return <a className="toast__action" href={action.href} target="_blank" rel="noopener noreferrer" onClick={onDone}>{action.label}</a>;
  }
  if (action.href) return <Link className="toast__action" to={action.href} onClick={onDone}>{action.label}</Link>;
  const onClick = () => {
    action.onClick?.();
    onDone();
  };
  return <button type="button" className="toast__action" onClick={onClick}>{action.label}</button>;
}

export const useToast = () => useContext(ToastContext);
