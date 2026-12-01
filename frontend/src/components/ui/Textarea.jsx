import { forwardRef } from "react";
import clsx from "clsx";
import Field, { useFieldIds } from "./Field";
import styles from "./forms.module.css";

/**
 * Multi-line text input.
 * @param {{ label?: any, help?: any, error?: any, optional?: boolean, rows?: number }} props
 */
const Textarea = forwardRef(function Textarea(
  { label, help, error, optional, labelHidden, id, className, readOnly, rows = 3, ...rest },
  ref,
) {
  const ids = useFieldIds({ id, help, error });
  return (
    <Field
      label={label}
      inputId={ids.inputId}
      optional={optional}
      help={help}
      helpId={ids.helpId}
      error={error}
      errorId={ids.errorId}
      labelHidden={labelHidden}
      className={className}
    >
      <div className={clsx(styles.control, styles.textarea, error && styles.invalid, readOnly && styles.readOnly)}>
        <textarea
          ref={ref}
          id={ids.inputId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy}
          readOnly={readOnly}
          {...rest}
        />
      </div>
    </Field>
  );
});

export default Textarea;
