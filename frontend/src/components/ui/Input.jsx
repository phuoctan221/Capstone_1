import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import clsx from "clsx";
import Field, { useFieldIds } from "./Field";
import Icon from "./Icon";
import styles from "./forms.module.css";

/**
 * Text input with label above and help/error below.
 *
 * @param {object} props
 * @param {import('react').ReactNode} [props.label]
 * @param {import('react').ReactNode} [props.help]
 * @param {import('react').ReactNode} [props.error] Sets aria-invalid and the error style.
 * @param {boolean} [props.optional]
 * @param {boolean} [props.labelHidden]
 * @param {import('react').ComponentType<any>} [props.icon] Leading Lucide icon.
 * @param {import('react').ReactNode} [props.trailing] Element inside the box, after the input.
 * @param {'sm'|'md'} [props.size='md']
 * Other props go to the <input> (type, value, onChange, readOnly, disabled, …).
 */
const Input = forwardRef(function Input(
  {
    label,
    help,
    error,
    optional,
    labelHidden,
    icon,
    trailing,
    size = "md",
    id,
    className,
    readOnly,
    disabled,
    ...rest
  },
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
          size === "sm" && styles.sm,
          error && styles.invalid,
          readOnly && styles.readOnly,
          disabled && styles.disabled,
        )}
      >
        {icon && <Icon as={icon} size={16} className={styles.controlIcon} />}
        <input
          ref={ref}
          id={ids.inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy}
          readOnly={readOnly}
          disabled={disabled}
          {...rest}
        />
        {trailing}
      </div>
    </Field>
  );
});

export default Input;

/**
 * Password input with a show/hide toggle (aria-pressed).
 * Same props as Input; `type` is managed internally.
 */
export const PasswordInput = forwardRef(function PasswordInput(props, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <Input
      ref={ref}
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          className={styles.reveal}
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          title={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        >
          <Icon as={visible ? EyeOff : Eye} size={16} />
        </button>
      }
    />
  );
});
