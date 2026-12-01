import { forwardRef } from "react";
import { CircleAlert } from "lucide-react";
import clsx from "clsx";
import { useFieldIds } from "./Field";
import Icon from "./Icon";
import styles from "./forms.module.css";

/**
 * Native checkbox with a clickable label.
 * @param {{ label: any, description?: any, error?: any, checked?: boolean, onChange?: Function }} props
 */
const Checkbox = forwardRef(function Checkbox({ label, description, error, id, className, ...rest }, ref) {
  const ids = useFieldIds({ id, help: description, error });
  return (
    <div className={clsx(styles.field, className)}>
      <label className={styles.check} htmlFor={ids.inputId}>
        <input
          ref={ref}
          type="checkbox"
          id={ids.inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy}
          {...rest}
        />
        <span className={styles.checkText}>
          <span>{label}</span>
          {description && <small id={ids.helpId}>{description}</small>}
        </span>
      </label>
      {error && (
        <p id={ids.errorId} className={styles.error} role="alert">
          <Icon as={CircleAlert} size={14} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
});

export default Checkbox;
