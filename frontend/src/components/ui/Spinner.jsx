import clsx from "clsx";
import styles from "./Spinner.module.css";

/**
 * Small inline spinner. Use only inside buttons (brief §5.9); page loading uses skeletons.
 * @param {{ size?: number, className?: string }} props
 */
export default function Spinner({ size = 16, className }) {
  return (
    <span
      className={clsx(styles.spinner, className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
