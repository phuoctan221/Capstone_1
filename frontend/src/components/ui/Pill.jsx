import clsx from "clsx";
import styles from "./Pill.module.css";

/**
 * Small status/category label. Text on tinted backgrounds uses the darker
 * variant of each colour for ≥ 4.5:1 contrast.
 *
 * @param {object} props
 * @param {'neutral'|'brand'|'ok'|'warn'|'bad'|'info'|'meaning'|'spelling'|'context'|
 *   'domain-general'|'domain-tech'|'domain-biz'|'outline'} [props.tone='neutral']
 * @param {import('react').ReactNode} [props.icon]
 */
export default function Pill({ tone = "neutral", icon, className, children, ...rest }) {
  return (
    <span className={clsx(styles.pill, styles[tone], className)} {...rest}>
      {icon}
      {children}
    </span>
  );
}

/** Dark CEFR level badge (A1…C2). */
export function CefrBadge({ level, className }) {
  if (!level) return null;
  return (
    <span className={clsx(styles.cefr, className)} title={`Cấp độ CEFR ${level}`}>
      {String(level).toUpperCase()}
    </span>
  );
}
