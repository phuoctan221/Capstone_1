import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import clsx from "clsx";
import Icon from "./Icon";
import { TOAST_EVENT } from "../../lib/notify";
import styles from "./Toast.module.css";

const ToastContext = createContext(null);

const MAX_VISIBLE = 3;
const TONE_ICONS = { ok: CircleCheck, bad: CircleAlert, warn: TriangleAlert, info: Info };

let counter = 0;

/**
 * @typedef {object} ToastOptions
 * @property {string} message
 * @property {string} [title]
 * @property {'neutral'|'ok'|'bad'|'warn'|'info'} [tone='neutral']
 * @property {import('react').ComponentType<any>} [icon] Overrides the tone icon.
 * @property {{label: string, onClick: () => void}} [action] e.g. "Gửi lại".
 * @property {number} [duration] ms; 0 keeps it until dismissed.
 *   Default: 10 s with an action, 8 s for `bad`, otherwise 5 s.
 * @property {string} [id] Showing a toast with an existing id replaces it.
 */

/**
 * Renders the toast stack (bottom-right, `aria-live="polite"`) and provides
 * `useToast()`. Code outside React can use `notify()` from lib/notify.js.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((options) => {
    const id = options.id || `toast-${++counter}`;
    const duration =
      options.duration ?? (options.action ? 10_000 : options.tone === "bad" ? 8_000 : 5_000);
    setToasts((list) => {
      const rest = list.filter((toast) => toast.id !== id);
      return [...rest, { tone: "neutral", ...options, id, duration }].slice(-MAX_VISIBLE);
    });
    return id;
  }, []);

  useEffect(() => {
    const onEvent = (event) => {
      if (event.detail?.message) show(event.detail);
    };
    window.addEventListener(TOAST_EVENT, onEvent);
    return () => window.removeEventListener(TOAST_EVENT, onEvent);
  }, [show]);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className={styles.viewport} aria-live="polite" aria-relevant="additions text">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss: dismissById }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(toast.duration);
  const startedAt = useRef(0);
  const { id } = toast;
  const onDismiss = useCallback(() => dismissById(id), [dismissById, id]);

  useEffect(() => {
    remaining.current = toast.duration;
  }, [toast.duration, toast.message]);

  useEffect(() => {
    if (!toast.duration || paused) return undefined;
    startedAt.current = Date.now();
    const timer = setTimeout(onDismiss, Math.max(0, remaining.current));
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [paused, toast.duration, toast.message, onDismiss]);

  const icon = toast.icon || TONE_ICONS[toast.tone];

  return (
    <div
      className={clsx(styles.toast, styles[toast.tone])}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {icon && <Icon as={icon} className={styles.icon} />}
      <div className={styles.body}>
        {toast.title && <strong className={styles.title}>{toast.title}</strong>}
        <span>{toast.message}</span>
      </div>
      {toast.action && (
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            onDismiss();
            toast.action.onClick();
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" className={styles.close} onClick={onDismiss} aria-label="Đóng thông báo">
        <Icon as={X} size={16} />
      </button>
    </div>
  );
}

/** @returns {{ show: (options: ToastOptions) => string, dismiss: (id: string) => void }} */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast() must be used inside <ToastProvider>.");
  return context;
}
