import { Compass } from "lucide-react";
import EmptyState from "../../components/ui/EmptyState";
import Button from "../../components/ui/Button";
import PublicLayout from "../../components/layout/PublicLayout";
import { useAuth } from "../../auth/AuthProvider";
import { homeFor } from "../../auth/redirects";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import styles from "./SystemPage.module.css";

/**
 * 404 — any URL that matches no route.
 * @param {{ inShell?: boolean }} props `inShell` renders only the card (inside AppShell/AdminShell).
 */
export default function NotFoundPage({ inShell = false }) {
  const { isAuthenticated, user } = useAuth();
  useDocumentTitle("Không tìm thấy trang");
  const card = (
      <section className={styles.card} aria-labelledby="not-found-title">
        <EmptyState
          icon={Compass}
          tone="neutral"
          headingLevel="h1"
          title={<span id="not-found-title">Không tìm thấy trang</span>}
          description="Đường dẫn có thể đã thay đổi hoặc trang không còn tồn tại. Kiểm tra lại địa chỉ hoặc quay về trang chủ."
        >
          <Button variant="primary" to={isAuthenticated ? homeFor(user) : "/"}>
            Về trang chủ
          </Button>
        </EmptyState>
        <p className={styles.code}>Mã lỗi 404</p>
      </section>
  );
  return inShell ? card : <PublicLayout>{card}</PublicLayout>;
}
