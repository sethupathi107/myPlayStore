import { cloneElement, isValidElement, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function Field({ label, hint, error, children, optional = false, className = "", trailing }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const valid = isValidElement(children);
  const controlId = valid ? children.props.id || id : undefined;
  const control = valid
    ? cloneElement(children, { id: controlId, "aria-describedby": [errorId, hintId].filter(Boolean).join(" ") || undefined, "aria-invalid": error ? true : undefined })
    : children;
  return (
    <div className={`field ${error ? "has-error" : ""} ${className}`}>
      {label ? (
        <div className="field__label-row">
          <label className="field__label" htmlFor={controlId}>
            {label}
            {optional ? <span className="field__optional"> (optional)</span> : null}
          </label>
          {trailing}
        </div>
      ) : null}
      {control}
      {error ? (
        <p id={errorId} className="field__error" role="alert">{error}</p>
      ) : hint ? (
        <p id={hintId} className="field__hint">{hint}</p>
      ) : null}
    </div>
  );
}

export function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="input-wrap">
      <input {...props} type={visible ? "text" : "password"} className="input input--with-action" />
      <button
        type="button"
        className="input-wrap__action"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
      >
        <Icon size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
