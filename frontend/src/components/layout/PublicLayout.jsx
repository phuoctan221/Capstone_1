import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import { homeFor } from "../../auth/redirects";
import ErrorBoundary from "../system/ErrorBoundary";
import Button from "../ui/Button";
import Logo from "./Logo";
import PageSkeleton from "./PageSkeleton";
import styles from "./PublicLayout.module.css";

/**
 * Pages for guests (Landing, 404): top navigation with sign-in / sign-up and a footer.
 * Signed-in visitors get a single "go to the app" button instead.
 */
export default function PublicLayout({ children }) {
  const { isAuthenticated, isAdmin, user } = useAuth();
  return (
    <div className={styles.public}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Logo to="/" subtitle="Học từ vựng thích ứng" />
          <nav aria-label="Tài khoản" className={styles.actions}>
            {isAuthenticated ? (
              <Button variant="primary" to={homeFor(user)}>
                {isAdmin ? "Vào trang quản trị" : "Vào trang học"}
              </Button>
            ) : (
              <>
                <Button variant="ghost" to="/login">
                  Đăng nhập
                </Button>
                <Button variant="primary" to="/register">
                  Tạo tài khoản miễn phí
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className={styles.main}>
        <ErrorBoundary>
          <Suspense fallback={<PageSkeleton />}>{children ?? <Outlet />}</Suspense>
        </ErrorBoundary>
      </main>
      <footer className={styles.footer}>
        <span>SmartVocab AI · Đồ án tốt nghiệp C1SE.97 · Đại học Duy Tân</span>
      </footer>
    </div>
  );
}
