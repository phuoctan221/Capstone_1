import ErrorBoundary from "./components/system/ErrorBoundary";
import RouteAnnouncer from "./components/system/RouteAnnouncer";
import AppRoutes from "./routes";

/**
 * Providers (Router, Toast, Auth) are mounted in main.jsx; routing, guards and
 * layouts live in routes.jsx. The outer boundary only catches errors thrown by a
 * layout itself — each layout has its own boundary around the page.
 */
export default function App() {
  return (
    <ErrorBoundary variant="screen">
      <AppRoutes />
      <RouteAnnouncer />
    </ErrorBoundary>
  );
}
