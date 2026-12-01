import Skeleton from "../ui/Skeleton";
import styles from "./PageSkeleton.module.css";

/**
 * Generic page placeholder shown while a route chunk loads.
 * Matches the common page layout: title + lead, then a grid of cards.
 * @param {{ variant?: 'page'|'focus' }} props
 */
export default function PageSkeleton({ variant = "page" }) {
  if (variant === "focus") {
    return (
      <div className={styles.focus} role="status" aria-label="Đang tải">
        <Skeleton height={10} radius="pill" />
        <Skeleton width="45%" height={54} radius="md" />
        <div className={styles.grid2}>
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} height={64} radius="md" />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.page} role="status" aria-label="Đang tải trang">
      <div className={styles.head}>
        <Skeleton width={320} height={32} radius="sm" />
        <Skeleton width={460} height={16} radius="sm" />
      </div>
      <div className={styles.grid}>
        <Skeleton height={220} radius="md" />
        <Skeleton height={220} radius="md" />
      </div>
      <Skeleton height={180} radius="md" />
    </div>
  );
}
