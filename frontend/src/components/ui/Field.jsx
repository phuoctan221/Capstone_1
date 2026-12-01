import { useId } from "react";
import { CircleAlert } from "lucide-react";
import clsx from "clsx";
import Icon from "./Icon";
import styles from "./forms.module.css";

/**
 * ids + aria wiring for a labelled control with optional help and error text.
 * @param {{ id?: string, help?: any, error?: any }} options
 */
export function useFieldIds({ id, help, error }) {
  const autoId = useId();
  const inputId = id || `f${autoId.replace(/:/g, "")}`;
  const helpId = help ? `${inputId}-help` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(" ") || undefined;
  return { inputId, helpId, errorId, describedBy };
}

/**
 * Label above, control, help/error below (brief §3.2).
 *
 * @param {object} props
 * @param {import('react').ReactNode} [props.label]
 * @param {string} props.inputId
 * @param {boolean} [props.optional] Adds "(không bắt buộc)".
 * @param {import('react').ReactNode} [props.help]
 * @param {import('react').ReactNode} [props.error] Shown instead of nothing; announced with role="alert".
 * @param {string} [props.helpId]
 * @param {string} [props.errorId]
 * @param {boolean} [props.labelHidden] Keep the label for screen readers only.
 */
export default function Field({
  label,
  inputId,
  optional,
  help,
  helpId,
  error,
  errorId,
  labelHidden,
  className,
  children,
}) {
  return (
    <div className={clsx(styles.field, className)}>
      {label && (
        <label htmlFor={inputId} className={clsx(styles.label, labelHidden && "sr-only")}>
          {label}
          {optional && <span className={styles.optional}> (không bắt buộc)</span>}
        </label>
      )}
      {children}
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          <Icon as={CircleAlert} size={14} />
          <span>{error}</span>
        </p>
      )}
      {help && (
        <p id={helpId} className={styles.help}>
          {help}
        </p>
      )}
    </div>
  );
}
