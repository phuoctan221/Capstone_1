import clsx from "clsx";
import Icon from "./Icon";
import styles from "./Card.module.css";

/**
 * Surface with a 1 px border, no shadow (brief §3.1).
 * @param {{ as?: string, padding?: 'none'|'sm'|'md', tone?: 'default'|'tinted'|'warn', className?: string }} props
 */
export default function Card({ as: Tag = "section", padding = "md", tone = "default", className, children, ...rest }) {
  return (
    <Tag
      className={clsx(styles.card, styles[`pad-${padding}`], tone !== "default" && styles[tone], className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}

/**
 * Card title row.
 * @param {{ title: any, id?: string, subtitle?: any, action?: any, level?: 'h2'|'h3' }} props
 */
export function CardHeader({ title, id, subtitle, action, level = "h2", className }) {
  const Heading = level;
  return (
    <div className={clsx(styles.header, className)}>
      <div className={styles.headerText}>
        <Heading id={id} className={styles.title}>
          {title}
        </Heading>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}

/**
 * Key number with label (dashboard/progress KPIs).
 *
 * @param {object} props
 * @param {any} props.label
 * @param {any} props.value Already formatted. Pass null to show the skeleton-free "—".
 * @param {any} [props.hint] Small text under the label.
 * @param {{ direction: 'up'|'down', text: string }} [props.trend]
 * @param {import('react').ComponentType<any>} [props.icon]
 */
export function StatCard({ label, value, hint, trend, icon, className }) {
  return (
    <div className={clsx(styles.card, styles["pad-md"], styles.stat, className)}>
      <div className={styles.statTop}>
        <span className={styles.statValue}>{value ?? "—"}</span>
        {icon && <Icon as={icon} className={styles.statIcon} />}
      </div>
      <div className={styles.statLabel}>{label}</div>
      {hint && <div className={styles.statHint}>{hint}</div>}
      {trend?.text && (
        <div className={clsx(styles.trend, trend.direction === "down" ? styles.down : styles.up)}>{trend.text}</div>
      )}
    </div>
  );
}
