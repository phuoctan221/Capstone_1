import { Link } from "react-router-dom";
import clsx from "clsx";
import styles from "./Logo.module.css";

/**
 * SmartVocab wordmark: green "S" tile with a marigold dot + name + subtitle.
 * @param {{ to?: string, subtitle?: string, compact?: boolean, inverted?: boolean, className?: string }} props
 *   `compact` shows only the tile (rail sidebar, mobile top bar).
 */
export default function Logo({ to = "/", subtitle, compact = false, inverted = false, className }) {
  const content = (
    <>
      <span className={styles.mark} aria-hidden="true">
        S
      </span>
      <span className={clsx(styles.text, compact && "sr-only")}>
        <b>SmartVocab</b>
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      </span>
    </>
  );
  const classes = clsx(styles.logo, inverted && styles.inverted, className);
  if (!to) return <span className={classes}>{content}</span>;
  return (
    <Link to={to} className={classes} aria-label={compact ? "SmartVocab — Trang chủ" : undefined}>
      {content}
    </Link>
  );
}
