import clsx from "clsx";
import styles from "./Skeleton.module.css";

/**
 * Placeholder block shaped like the final content (brief §5.9).
 * Purely decorative: wrap a group of skeletons in an element with
 * `role="status"` + an accessible label instead of labelling each block.
 *
 * @param {{ width?: number|string, height?: number|string, radius?: 'sm'|'md'|'lg'|'pill', className?: string }} props
 */
export default function Skeleton({ width = "100%", height = 14, radius = "sm", className, style }) {
  return (
    <span
      className={clsx(styles.skeleton, styles[radius], className)}
      style={{ width, height, ...style }}
      aria-hidden="true"
    />
  );
}
