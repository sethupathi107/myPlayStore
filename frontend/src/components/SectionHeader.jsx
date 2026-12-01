import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export function SectionHeader({ title, subtitle, eyebrow, action, id, children }) {
  return (
    <div className="section-header">
      <div className="section-header__text">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2 id={id} className="section-header__title">{title}</h2>
        {subtitle ? <p className="section-header__subtitle">{subtitle}</p> : null}
      </div>
      {action || children ? (
        <div className="section-header__actions">
          {children}
          {action ? (
            <Link to={action.to} className="section-header__link">
              {action.label}
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export const PageHeader = ({ eyebrow, title, subtitle, actions }) => (
  <header className="page-header">
    <div className="page-header__text">
      {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
      <h1 className="page-header__title">{title}</h1>
      {subtitle ? <p className="page-header__subtitle">{subtitle}</p> : null}
    </div>
    {actions ? <div className="page-header__actions">{actions}</div> : null}
  </header>
);
