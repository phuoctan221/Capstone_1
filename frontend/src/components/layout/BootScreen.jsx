import Logo from "./Logo";
import styles from "./BootScreen.module.css";

/** Full-screen state while the stored session is being verified. */
export default function BootScreen({ label = "Đang kiểm tra phiên đăng nhập…" }) {
  return (
    <div className={styles.boot} role="status" aria-live="polite">
      <Logo to={null} subtitle="Học từ vựng thích ứng" />
      <span className={styles.bar} aria-hidden="true" />
      <p className={styles.label}>{label}</p>
    </div>
  );
}
