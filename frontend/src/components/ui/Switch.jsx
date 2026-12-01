import { useId } from "react";
import clsx from "clsx";
import styles from "./forms.module.css";

/**
 * On/off toggle (`role="switch"`).
 * @param {{ checked: boolean, onChange: (next: boolean) => void, label: any, labelHidden?: boolean, disabled?: boolean }} props
 */
export default function Switch({ checked, onChange, label, labelHidden, disabled, id, className }) {
  const autoId = useId();
  const labelId = `${id || `s${autoId.replace(/:/g, "")}`}-label`;
  return (
    <span className={clsx(styles.switchRow, className)}>
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={Boolean(checked)}
        aria-labelledby={labelId}
        disabled={disabled}
        className={styles.switch}
        onClick={() => onChange(!checked)}
      />
      <span id={labelId} className={labelHidden ? "sr-only" : undefined}>
        {label}
      </span>
    </span>
  );
}
