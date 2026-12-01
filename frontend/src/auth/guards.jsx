import { Navigate, Outlet, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { homeFor, loginPathFor, postLoginPath } from "./redirects";
import BootScreen from "../components/layout/BootScreen";

/**
 * Route guards. Each one renders `children` when given, otherwise an `<Outlet />`,
 * so they work both as wrappers and as layout routes.
 */

function render(children) {
  return children ?? <Outlet />;
}

/** Signed-in users only; others go to `/login?next=<this page>`. */
export function RequireAuth({ children }) {
  const { status, isAuthenticated } = useAuth();
  const location = useLocation();
  if (status === "checking") return <BootScreen />;
  if (!isAuthenticated) return <Navigate to={loginPathFor(location)} replace />;
  return render(children);
}

/**
 * Only users with `role`. Anyone else sees `fallback` (the 403 page) instead of
 * being silently redirected, so the URL stays and the reason is explained.
 */
export function RequireRole({ role, fallback = null, children }) {
  const auth = useAuth();
  if (auth.status === "checking") return <BootScreen />;
  if (auth.role !== role) return fallback;
  return render(children);
}

/** Learners who have not finished onboarding are sent to `/onboarding` first. */
export function RequireOnboarded({ children }) {
  const { user, isAdmin } = useAuth();
  if (!isAdmin && user?.onboarded === false) return <Navigate to="/onboarding" replace />;
  return render(children);
}

/** Onboarding pages: learners who still need it. */
export function RequireNotOnboarded({ children }) {
  const { user, isAdmin } = useAuth();
  if (isAdmin) return <Navigate to="/admin" replace />;
  if (user?.onboarded !== false) return <Navigate to="/dashboard" replace />;
  return render(children);
}

/** Login/register pages: signed-in users go to `?next=` (if safe) or their home. */
export function RedirectIfAuthed({ children }) {
  const { status, isAuthenticated, user } = useAuth();
  const [params] = useSearchParams();
  if (status === "checking") return <BootScreen />;
  if (isAuthenticated) return <Navigate to={postLoginPath(user, params.get("next"))} replace />;
  return render(children);
}

/** `/`: send signed-in users home; guests to login (Landing arrives in Phase 4). */
export function RootRedirect() {
  const { status, isAuthenticated, user } = useAuth();
  if (status === "checking") return <BootScreen />;
  return <Navigate to={isAuthenticated ? homeFor(user) : "/login"} replace />;
}
