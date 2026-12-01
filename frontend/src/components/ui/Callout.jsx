import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import clsx from "clsx";
import Icon from "./Icon";
import styles from "./Callout.module.css";

const ICONS = { info: Info, ok: CircleCheck, warn: TriangleAlert, bad: CircleAlert };

/**
 * Inline message box.
 *
 * @param {object} props
 * @param {'info'|'ok'|'warn'|'bad'} [props.tone='info']
 * @param {any} [props.title]
 * @param {import('react').ComponentType<any>} [props.icon] Overrides the tone icon.
 * @param {boolean} [props.live] Announce when it appears (`role="alert"` for bad, `status` otherwise).
 * @param {any} [props.action] Button/link on the right.
 */
export default function Callout({ tone = "info", title, icon, live = false, action, className, children }) {
  const role = live ? (tone === "bad" ? "alert" : "status") : undefined;
  return (
    <div className={clsx(styles.callout, styles[tone], className)} role={role}>
      <Icon as={icon || ICONS[tone]} className={styles.icon} />
      <div className={styles.body}>
        {title && <strong className={styles.title}>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
