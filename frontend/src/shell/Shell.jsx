import { Component, Suspense, useEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { ErrorState, LoadingRegion, Skeleton, SkeletonText } from "../components";
import { CommandPalette } from "../features/search/CommandPalette";
import { BottomTabs } from "./BottomTabs";
import { Footer } from "./Footer";
import { TopBar } from "./TopBar";
import "./shell.css";

class ErrorBoundary extends Component {
  state = { error: null, key: this.props.resetKey };
  static getDerivedStateFromError(error) {
    return { error };
  }
  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }
  componentDidCatch(error, info) {
    console.error("Page crashed:", error, info?.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="container page">
        <ErrorState title="This page hit a snag" error={this.state.error.message || "An unexpected error occurred."} onRetry={() => this.setState({ error: null })} />
      </div>
    );
  }
}

const fallback = (
  <LoadingRegion label="Loading page" className="container page">
    <div className="stack" style={{ "--stack-gap": "12px", maxWidth: 560 }}>
      <Skeleton width={90} height={12} />
      <Skeleton width="70%" height={36} radius="md" />
      <SkeletonText lines={2} />
    </div>
    <div className="grid-cards">
      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} height={150} radius="lg" />)}
    </div>
  </LoadingRegion>
);

export function Shell() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);
  return (
    <div className="shell">
      <a href="#main" className="skip-link">Skip to content</a>
      <TopBar />
      <main id="main" className="shell__main" tabIndex={-1}>
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={fallback}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
      <BottomTabs />
      <CommandPalette />
    </div>
  );
}
