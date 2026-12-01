import { Component } from "react";
import { TriangleAlert } from "lucide-react";
import EmptyState from "../ui/EmptyState";
import Button from "../ui/Button";
import styles from "./ErrorBoundary.module.css";

function isChunkError(error) {
  const message = String(error?.message || "");
  return (
    error?.name === "ChunkLoadError" ||
    /dynamically imported module|Importing a module script failed|Loading chunk/i.test(message)
  );
}

/**
 * Catches render errors so one broken page never blanks the whole app.
 * Pass `resetKey` (e.g. the pathname) to clear the error when the user navigates.
 * No stack traces are shown to users; the message is printed in development only.
 *
 * @param {{ resetKey?: string, variant?: 'page'|'screen', children: import('react').ReactNode }} props
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.error("ErrorBoundary caught:", error, info?.componentStack);
    }
  }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const chunk = isChunkError(error);
    return (
      <div className={this.props.variant === "screen" ? styles.screen : styles.page}>
        <div className={styles.card} role="alert">
          <EmptyState
            icon={TriangleAlert}
            tone="danger"
            title={chunk ? "Ứng dụng vừa được cập nhật" : "Không hiển thị được trang này"}
            description={
              chunk
                ? "Tải lại trang để dùng phiên bản mới. Dữ liệu học tập của bạn không bị ảnh hưởng."
                : "Đã xảy ra lỗi khi hiển thị nội dung. Tải lại trang; nếu lỗi lặp lại, quay về trang chủ."
            }
          >
            <Button variant="primary" onClick={() => window.location.reload()}>
              Tải lại trang
            </Button>
            <Button variant="secondary" href="/">
              Về trang chủ
            </Button>
          </EmptyState>
          {import.meta.env.DEV && <pre className={styles.dev}>{String(error?.message || error)}</pre>}
        </div>
      </div>
    );
  }
}
