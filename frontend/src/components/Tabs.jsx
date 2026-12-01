import { useRef } from "react";

export function Tabs({ tabs, value, onChange, label, idPrefix, className }) {
  const refs = useRef({});
  function onKeyDown(event) {
    const index = tabs.findIndex((tab) => tab.id === value);
    const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const id = tabs[next].id;
    onChange(id);
    refs.current[id]?.focus();
  }
  return (
    <div role="tablist" aria-label={label} className={`tabs tabs--underline ${className}`} onKeyDown={onKeyDown}>
      {tabs.map(({ id, label: tabLabel, count, icon: Icon }) => (
        <button
          key={id}
          ref={(node) => (refs.current[id] = node)}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${id}`}
          aria-selected={id === value}
          aria-controls={`${idPrefix}-panel-${id}`}
          tabIndex={id === value ? 0 : -1}
          className={`tab ${id === value ? "is-active" : ""}`}
          onClick={() => onChange(id)}
        >
          {Icon ? <Icon size={16} aria-hidden="true" /> : null}
          <span>{tabLabel}</span>
          {count != null ? <span className="tab__count tabular">{count}</span> : null}
        </button>
      ))}
    </div>
  );
}
