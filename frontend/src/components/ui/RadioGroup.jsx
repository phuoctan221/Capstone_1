import { useId } from "react";
import clsx from "clsx";
import styles from "./forms.module.css";

/**
 * Group of native radio buttons inside a fieldset/legend.
 *
 * @param {object} props
 * @param {string} props.legend
 * @param {string} [props.name] Defaults to a generated name.
 * @param {Array<{value: string, label: any, description?: any, disabled?: boolean}>} props.options
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 * @param {boolean} [props.legendHidden]
 */
export default function RadioGroup({ legend, name, options, value, onChange, legendHidden, className }) {
  const autoName = useId();
  const groupName = name || `r${autoName.replace(/:/g, "")}`;
  return (
    <fieldset className={clsx(styles.fieldset, className)}>
      <legend className={clsx(styles.legend, legendHidden && "sr-only")}>{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.check}>
          <input
            type="radio"
            name={groupName}
            value={option.value}
            checked={value === option.value}
            disabled={option.disabled}
            onChange={() => onChange(option.value)}
          />
          <span className={styles.checkText}>
            <span>{option.label}</span>
            {option.description && <small>{option.description}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
