import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import clsx from "clsx";
import Icon from "./Icon";
import IconButton from "./IconButton";
import { useFocusTrap } from "./useFocusTrap";
import styles from "./Overlay.module.css";

/**
 * Centered dialog (`role="dialog"`, `aria-modal`), focus trapped, Esc closes.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {any} props.title
 * @param {any} [props.description]
 * @param {any} [props.footer]
 * @param {'dialog'|'alertdialog'} [props.role='dialog']
 * @param {boolean} [props.dismissable=true] Overlay click / Esc / close button.
 * @param {import('react').RefObject<HTMLElement>} [props.initialFocus]
 */
export default function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  role = "dialog",
  dismissable = true,
  initialFocus,
  className,
  children,
}) {
  const ref = useRef(null);
  const id = useId().replace(/:/g, "");
  useFocusTrap(ref, open, { onEscape: dismissable ? onClose : undefined, initialFocus });
  if (!open) return null;
  return createPortal(
    <div className={styles.layer}>
      <div className={styles.overlay} onClick={dismissable ? onClose : undefined} aria-hidden="true" />
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={`m${id}-title`}
        aria-describedby={description ? `m${id}-desc` : undefined}
        tabIndex={-1}
        className={clsx(styles.modal, className)}
      >
        <div className={styles.modalHead}>
          <h2 id={`m${id}-title`} className={styles.title}>
            {title}
          </h2>
          {dismissable && (
            <IconButton label="Đóng" variant="ghost" size="sm" onClick={onClose}>
              <Icon as={X} />
            </IconButton>
          )}
        </div>
        {description && (
          <p id={`m${id}-desc`} className={styles.description}>
            {description}
          </p>
        )}
        {children && <div className={styles.modalBody}>{children}</div>}
        {footer && <div className={styles.modalFoot}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
