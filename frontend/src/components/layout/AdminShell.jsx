import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import clsx from "clsx";
import { useAuth } from "../../auth/AuthProvider";
import ErrorBoundary from "../system/ErrorBoundary";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import PageSkeleton from "./PageSkeleton";
import { ADMIN_NAV } from "./navItems";
import { useLogout } from "./useLogout";
import styles from "./Shell.module.css";
// Styles of the existing admin pages (rendered inside this shell until Phase 4 rebuilds them).
import "../../pages/AdminPages.css";

/**
 * Admin layout: admin navigation + "Vai trò: Admin" in the top bar.
 * Loaded lazily so learner bundles never include admin code or styles.
 */
export default function AdminShell() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const logout = useLogout();

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skip}>
        Bỏ qua điều hướng
      </a>
      <div className={styles.side}>
        <Sidebar
          nav={ADMIN_NAV}
          navLabel="Điều hướng quản trị"
          homeTo="/admin"
          subtitle="Bảng quản trị"
          user={user}
          userCaption="Quản trị viên"
          avatarTone="meaning"
          onLogout={logout}
        />
      </div>
      <div className={styles.main}>
        <Topbar variant="admin" user={user} isAdmin caption="Quản trị viên" homeTo="/admin" onLogout={logout} />
        <main id="main-content" tabIndex={-1} className={clsx(styles.content, styles.adminContent)}>
          <div className={styles.inner}>
            <ErrorBoundary resetKey={pathname}>
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}
