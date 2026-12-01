import { NavLink, useLocation } from "react-router-dom";
import { Compass, LayoutGrid, Library, Search, UserRound } from "lucide-react";

const TABS = [
  { to: "/", label: "Discover", Icon: Compass, end: true },
  { to: "/categories", label: "Categories", Icon: LayoutGrid, also: /^\/category\// },
  { to: "/search", label: "Search", Icon: Search },
  { to: "/library", label: "Library", Icon: Library },
  { to: "/account", label: "Account", Icon: UserRound },
];

export function BottomTabs() {
  const { pathname } = useLocation();
  return (
    <nav className="bottom-tabs glass" aria-label="Primary">
      {TABS.map(({ to, label, Icon, end, also }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `bottom-tabs__item ${isActive || also?.test(pathname) ? "is-active" : ""}`}>
          <span className="bottom-tabs__icon">
            <Icon size={21} aria-hidden="true" />
          </span>
          <span className="bottom-tabs__label">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
