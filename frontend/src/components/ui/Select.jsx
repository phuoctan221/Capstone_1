import { forwardRef } from "react";
import { ChevronDown } from "lucide-react";
import clsx from "clsx";
import Field, { useFieldIds } from "./Field";
import Icon from "./Icon";
import styles from "./forms.module.css";

/**
 * Native <select> styled like the other inputs.
 *
 * @param {object} props
 * @param {Array<{value: string, label: string, disabled?: boolean}>} [props.options]
 *   Or pass <option> children.
 * @param {import('react').ReactNode} [props.label]
 * @param {import('react').ReactNode} [props.help]
 * @param {import('react').ReactNode} [props.error]
 * @param {'sm'|'md'} [props.size='md']
 */
const Select = forwardRef(function Select(
  { label, help, error, optional, labelHidden, options, size = "md", id, className, children, disabled, ...rest },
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
      <div
        className={clsx(
          styles.control,
          styles.select,
          size === "sm" && styles.sm,
          error && styles.invalid,
          disabled && styles.disabled,
        )}
      >
        <select
          ref={ref}
          id={ids.inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy}
          disabled={disabled}
          {...rest}
        >
          {options
            ? options.map((option) => (
                <option key={option.value} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))
            : children}
        </select>
        <Icon as={ChevronDown} size={16} className={styles.selectChevron} />
      </div>
    </Field>
  );
});

export default Select;
