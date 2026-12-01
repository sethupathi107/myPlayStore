import { NavLink, useLocation } from "react-router-dom";
import { Search } from "lucide-react";
import { IconButton } from "../components";
import { GlobalSearch } from "../features/search/GlobalSearch";
import { NotificationsBell } from "../features/notifications/NotificationsBell";
import { AccountMenu } from "./AccountMenu";
import { Brand } from "./Brand";

const NAV = [
  { to: "/", label: "Discover", end: true },
  { to: "/categories", label: "Categories", also: /^\/category\// },
  { to: "/library", label: "Library" },
  { to: "/developer", label: "Developer", also: /^\/(publish$|apps\/[^/]+\/edit$)/ },
];

export function TopBar() {
  const { pathname } = useLocation();
  return (
    <header className="topbar glass">
      <div className="topbar__inner container">
        <Brand />
        <nav className="topbar__nav" aria-label="Primary">
          {NAV.map(({ to, label, end, also }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `topbar__link ${isActive || also?.test(pathname) ? "is-active" : ""}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="topbar__search" style={pathname === "/search" ? { visibility: "hidden" } : undefined}>
          <GlobalSearch />
        </div>
        <div className="topbar__actions">
          <IconButton icon={Search} label="Search" to="/search" className="topbar__search-icon" />
          <NotificationsBell />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
