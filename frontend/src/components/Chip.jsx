import { Link } from "react-router-dom";

export function Chip({ selected, count, to, children, ...rest }) {
  const Tag = to ? Link : "button";
  return (
    <Tag
      className={`chip ${selected ? "is-selected" : ""}`}
      {...(to ? { to } : { type: "button", "aria-pressed": selected === undefined ? undefined : !!selected })}
      {...rest}
    >
      <span>{children}</span>
      {count != null ? <span className="chip__count tabular">{count}</span> : null}
    </Tag>
  );
}
