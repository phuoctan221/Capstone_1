import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import clsx from "clsx";
import Icon from "./Icon";
import IconButton from "./IconButton";
import { useFocusTrap } from "./useFocusTrap";
import styles from "./Overlay.module.css";

/**
 * Side panel from the right (560 px; full width on phones). Focus trapped, Esc closes.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {any} props.title
 * @param {any} [props.subtitle]
 * @param {any} [props.footer]
 * @param {number} [props.width=560]
 */
export default function Drawer({ open, onClose, title, subtitle, footer, width = 560, className, children }) {
  const ref = useRef(null);
  const id = useId().replace(/:/g, "");
  useFocusTrap(ref, open, { onEscape: onClose });
  if (!open) return null;
  return createPortal(
    <div className={styles.layer}>
      <div className={styles.overlay} onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`d${id}-title`}
        tabIndex={-1}
        className={clsx(styles.drawer, className)}
        style={{ width }}
      >
        <div className={styles.drawerHead}>
          <div>
            <h2 id={`d${id}-title`} className={styles.title}>
              {title}
            </h2>
            {subtitle && <p className={styles.description}>{subtitle}</p>}
          </div>
          <IconButton label="Đóng" variant="ghost" onClick={onClose}>
            <Icon as={X} />
          </IconButton>
        </div>
        <div className={styles.drawerBody}>{children}</div>
        {footer && <div className={styles.drawerFoot}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
