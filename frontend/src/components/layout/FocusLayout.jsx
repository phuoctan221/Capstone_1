import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import clsx from "clsx";
import ErrorBoundary from "../system/ErrorBoundary";
import PageSkeleton from "./PageSkeleton";
import styles from "./FocusLayout.module.css";

/**
 * Distraction-free layout for exercises, flashcard sessions and placement tests:
 * no sidebar, no top bar. Each screen renders its own focus header
 * (exit · progress · counter · timer) and bottom action bar.
 *
 * @param {{ contained?: boolean, children?: import('react').ReactNode }} props
 *   `contained` centres older pages in a 960 px column (until Phase 3 rebuilds them).
 */
export default function FocusLayout({ contained = false, children }) {
  const { pathname } = useLocation();
  return (
    <div className={styles.focus}>
      <main id="main-content" tabIndex={-1} className={clsx(styles.main, contained && styles.contained)}>
        <ErrorBoundary resetKey={pathname}>
          <Suspense
            fallback={
              <div className={styles.fallback}>
                <PageSkeleton variant="focus" />
              </div>
            }
          >
            {children ?? <Outlet />}
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}
