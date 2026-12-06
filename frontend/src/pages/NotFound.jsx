import { useLocation } from "react-router-dom";
import { Compass, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePageTitle } from "../lib/hooks";
import { Button } from "../components";
import { Brand } from "../shell/Brand";
import "./notfound.css";

export default function NotFound() {
  usePageTitle("Page not found");
  const { user } = useAuth();
  const { pathname } = useLocation();
  return (
    <div className={`notfound ${user ? "" : "notfound--bare"}`}>
      {user ? null : <Brand size="lg" />}
      <div className="notfound__inner container container--narrow">
        <h1 className="notfound__title">Page not found</h1>
        <p className="notfound__body">
          The link may be broken, or the app may have been removed by its publisher. Search the store or go back to
          Discover.
        </p>
        <p className="notfound__code">
          Error 404 · <span className="mono">{pathname}</span>
        </p>
        <div className="notfound__actions">
          {user ? (
            <>
              <Button to="/" variant="primary" icon={Compass}>Back to Discover</Button>
              <Button to="/search" variant="secondary" icon={Search}>Search apps</Button>
            </>
          ) : (
            <Button to="/login" variant="primary">Sign in</Button>
          )}
        </div>
      </div>
    </div>
  );
}
