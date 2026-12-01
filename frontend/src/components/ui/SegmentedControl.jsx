import { useRef } from "react";
import clsx from "clsx";
import styles from "./forms.module.css";

/**
 * Single choice among a few options (`role="radiogroup"`, roving tabindex,
 * ←/→/Home/End move and select).
 *
 * @param {object} props
 * @param {string} props.label Accessible name.
 * @param {Array<{value: any, label: any, disabled?: boolean}>} props.options
 * @param {any} props.value
 * @param {(value: any) => void} props.onChange
 * @param {boolean} [props.block] Stretch to full width.
 */
export default function SegmentedControl({ label, options, value, onChange, block, className }) {
  const refs = useRef([]);
  const enabled = options.filter((option) => !option.disabled);
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  const move = (delta) => {
    const currentEnabled = enabled.findIndex((option) => option.value === value);
    const next = enabled[(currentEnabled + delta + enabled.length) % enabled.length];
    if (!next) return;
    onChange(next.value);
    refs.current[options.indexOf(next)]?.focus();
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Home" && enabled[0]) {
      event.preventDefault();
      onChange(enabled[0].value);
      refs.current[options.indexOf(enabled[0])]?.focus();
    } else if (event.key === "End" && enabled.length) {
      event.preventDefault();
      const last = enabled[enabled.length - 1];
      onChange(last.value);
      refs.current[options.indexOf(last)]?.focus();
    }
  };

  return (
    <div
      role="radiogroup"
      tabIndex={-1}
      aria-label={label}
      className={clsx(styles.segmented, block && styles.segmentedBlock, className)}
      onKeyDown={onKeyDown}
    >
      {options.map((option, index) => (
        <button
          key={String(option.value)}
          ref={(node) => {
            refs.current[index] = node;
          }}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={index === activeIndex ? 0 : -1}
          disabled={option.disabled}
          className={styles.segment}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
