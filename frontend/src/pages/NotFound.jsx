import { Compass, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePageTitle } from "../lib/hooks";
import { Button } from "../components";
import { Brand } from "../shell/Brand";
import "./notfound.css";

export default function NotFound() {
  usePageTitle("Page not found");
  const { user } = useAuth();
  return (
    <div className={`notfound ${user ? "" : "notfound--bare"}`}>
      {user ? null : <Brand size="lg" />}
      <div className="notfound__inner container container--narrow">
        <p className="notfound__code" aria-hidden="true">404</p>
        <h1 className="notfound__title">This page wandered off</h1>
        <p className="notfound__body">
          The link may be broken, or the app may have been removed by its publisher. Try searching the store or head
          back to Discover.
        </p>
        <div className="notfound__actions">
          {user ? (
            <>
              <Button to="/" variant="primary" size="lg" icon={Compass}>Back to Discover</Button>
              <Button to="/search" size="lg" icon={Search}>Search apps</Button>
            </>
          ) : (
            <Button to="/login" variant="primary" size="lg">Sign in</Button>
          )}
        </div>
      </div>
    </div>
  );
}
