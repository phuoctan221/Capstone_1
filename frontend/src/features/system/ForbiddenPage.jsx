import { Lock } from "lucide-react";
import EmptyState from "../../components/ui/EmptyState";
import Button from "../../components/ui/Button";
import { useAuth } from "../../auth/AuthProvider";
import { homeFor } from "../../auth/redirects";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import styles from "./SystemPage.module.css";

/** 403 — shown in place of admin pages when a learner opens an /admin URL. */
export default function ForbiddenPage() {
  const { user } = useAuth();
  useDocumentTitle("Không có quyền truy cập");
  return (
    <section className={styles.card} aria-labelledby="forbidden-title">
      <EmptyState
        icon={Lock}
        tone="danger"
        headingLevel="h1"
        title={<span id="forbidden-title">Trang này chỉ dành cho quản trị viên</span>}
        description="Tài khoản của bạn có vai trò Học viên. Liên hệ quản trị viên nếu bạn cần quyền truy cập."
      >
        <Button variant="secondary" to={homeFor(user)}>
          Về Tổng quan
        </Button>
      </EmptyState>
      <p className={styles.code}>Mã lỗi 403</p>
    </section>
  );
}
