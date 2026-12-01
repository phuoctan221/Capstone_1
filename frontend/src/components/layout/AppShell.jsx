import { Suspense, lazy, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import clsx from "clsx";
import { useAuth } from "../../auth/AuthProvider";
import { homeFor } from "../../auth/redirects";
import { useDueCount } from "../../hooks/useDueCount";
import ErrorBoundary from "../system/ErrorBoundary";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import BottomTabBar from "./BottomTabBar";
import PageSkeleton from "./PageSkeleton";
import { LEARNER_NAV, LEARNER_TABS } from "./navItems";
import { useLogout } from "./useLogout";
import styles from "./Shell.module.css";

const ChatWidget = lazy(() => import("../ChatWidget"));

export function learnerCaption(user) {
  if (user?.role === "admin") return "Quản trị viên";
  return user?.learning_level ? `Học viên · ${user.learning_level}` : "Học viên";
}

/**
 * Learner layout: Sidebar (Học tập / Theo dõi / Mở rộng) + Topbar + page.
 * Phones get the BottomTabBar instead of the sidebar.
 * Renders `children` when given (e.g. the 403 page), otherwise the nested route.
 */
export default function AppShell({ children }) {
  const { user, isAdmin, refreshUser } = useAuth();
  const { pathname } = useLocation();
  const logout = useLogout();
  const due = useDueCount(pathname);

  // Keep streak/XP chips current while moving around (throttled in AuthProvider).
  useEffect(() => {
    refreshUser();
  }, [pathname, refreshUser]);

  // Lets global CSS keep toasts clear of the chat launcher and the tab bar.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.shell = "app";
    return () => {
      delete root.dataset.shell;
    };
  }, []);

  const badges = { due };
  const caption = learnerCaption(user);

  return (
    <div className={clsx(styles.shell, styles.withTabbar)}>
      <a href="#main-content" className={styles.skip}>
        Bỏ qua điều hướng
      </a>
      <div className={styles.side}>
        <Sidebar
          nav={LEARNER_NAV}
          navLabel="Điều hướng học tập"
          homeTo="/dashboard"
          subtitle="Học từ vựng thích ứng"
          badges={badges}
          user={user}
          userCaption={caption}
          onLogout={logout}
        />
      </div>
      <div className={styles.main}>
        <Topbar
          variant="learner"
          user={user}
          isAdmin={isAdmin}
          caption={caption}
          homeTo={homeFor(user)}
          onLogout={logout}
        />
        <main id="main-content" tabIndex={-1} className={styles.content}>
          <div className={styles.inner}>
            <ErrorBoundary resetKey={pathname}>
              <Suspense fallback={<PageSkeleton />}>{children ?? <Outlet />}</Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>
      <BottomTabBar items={LEARNER_TABS} badges={badges} />
      <Suspense fallback={null}>
        <ChatWidget />
      </Suspense>
    </div>
  );
}
