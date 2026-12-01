import { NavLink, Outlet } from "react-router-dom";
import { ChartColumn, FileSpreadsheet, Tags } from "lucide-react";
import { PageHeader } from "../../components";
import "../../features/developer/developer.css";

const SECTIONS = [
  ["", "Overview", ChartColumn],
  ["/exports", "Exports", FileSpreadsheet],
  ["/categories", "Categories", Tags],
];

export default function AdminLayout() {
  return (
    <div className="container page admin">
      <div className="admin-top">
        <PageHeader eyebrow="Admin" title="Store admin" subtitle="Downloads, accounts, CSV exports and categories across all of hommer." />
        <nav className="tabs tabs--underline" aria-label="Admin sections">
          {SECTIONS.map(([path, label, Icon]) => (
            <NavLink key={path} to={`/admin${path}`} end={!path} className={({ isActive }) => `tab ${isActive ? "is-active" : ""}`}>
              <Icon size={16} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <Outlet />
    </div>
  );
}
