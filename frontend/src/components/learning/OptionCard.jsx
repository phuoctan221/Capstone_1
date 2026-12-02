import { forwardRef, useRef } from "react";
import { Check, X } from "lucide-react";
import clsx from "clsx";
import Icon from "../ui/Icon";
import { useHotkeys } from "../../lib/keyboard";
import styles from "./OptionCard.module.css";

const STATE_TEXT = {
  correct: " — đáp án đúng",
  wrong: " — lựa chọn của bạn, chưa đúng",
  removed: " — đã loại bởi gợi ý",
};

/**
 * One answer option. Whole card is clickable (min-height 64 px, 54 on phones).
 *
 * @param {object} props
 * @param {number} props.index 1-based number shown in the key box.
 * @param {'default'|'selected'|'correct'|'wrong'|'removed'|'dimmed'} [props.state='default']
 * @param {boolean} [props.disabled]
 * @param {() => void} props.onSelect
 * @param {boolean} [props.checked] aria-checked (defaults to state === 'selected').
 */
const OptionCard = forwardRef(function OptionCard(
  { index, state = "default", disabled, onSelect, checked, tabIndex, onKeyDown, children },
  ref,
) {
  const inactive = disabled || state === "removed";
  return (
    <button
      ref={ref}
      type="button"
      role="radio"
      aria-checked={checked ?? state === "selected"}
      aria-disabled={inactive || undefined}
      tabIndex={tabIndex}
      className={clsx(styles.option, styles[state])}
      onClick={() => {
        if (!inactive) onSelect?.();
      }}
      onKeyDown={onKeyDown}
    >
      <span className={styles.key} aria-hidden="true">
        {state === "correct" ? <Icon as={Check} size={15} /> : state === "wrong" ? <Icon as={X} size={15} /> : index}
      </span>
      <span className={styles.text}>
        {children}
        {STATE_TEXT[state] && <span className="sr-only">{STATE_TEXT[state]}</span>}
      </span>
    </button>
  );
});

export default OptionCard;

/**
 * Radio group of OptionCards with keyboard support:
 * 1–4 pick an option (anywhere on the page), ←/→/↑/↓ move between options.
 *
 * @param {object} props
 * @param {string} props.label Accessible name of the group.
 * @param {Array<{value: string, label: any}>} props.options
 * @param {string|null} props.value Selected value.
 * @param {(value: string) => void} props.onChange
 * @param {Record<string, 'correct'|'wrong'|'removed'|'dimmed'>} [props.states] Overrides per value.
 * @param {boolean} [props.disabled] Locks the choice (after checking).
 * @param {boolean} [props.hotkeys=true] Enable the 1–4 shortcuts.
 * @param {() => void} [props.onEnter] Enter on the already selected option (e.g. "Kiểm tra").
 */
export function OptionGroup({
  label,
  options,
  value,
  onChange,
  states = {},
  disabled = false,
  hotkeys = true,
  onEnter,
  className,
}) {
  const refs = useRef([]);
  const selectable = (option) => !disabled && states[option.value] !== "removed";

  const digitBindings = {};
  options.forEach((option, index) => {
    digitBindings[String(index + 1)] = () => {
      if (selectable(option)) {
        onChange(option.value);
        refs.current[index]?.focus();
      }
    };
  });
  useHotkeys(digitBindings, { enabled: hotkeys && !disabled });

  const focusIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );

  const onKeyDown = (event, index) => {
    if (event.key === "Enter" && onEnter && !disabled) {
      event.preventDefault();
      if (options[index].value === value) onEnter();
      else if (selectable(options[index])) onChange(options[index].value);
      return;
    }
    const delta = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    for (let step = 1; step <= options.length; step += 1) {
      const next = (index + delta * step + options.length) % options.length;
      if (selectable(options[next])) {
        onChange(options[next].value);
        refs.current[next]?.focus();
        return;
      }
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={clsx(styles.group, className)}
    >
      {options.map((option, index) => {
        const state = states[option.value] || (option.value === value ? "selected" : "default");
        return (
          <OptionCard
            key={option.value}
            ref={(node) => {
              refs.current[index] = node;
            }}
            index={index + 1}
            state={state}
            checked={option.value === value}
            disabled={disabled}
            tabIndex={index === focusIndex ? 0 : -1}
            onSelect={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {option.label}
          </OptionCard>
        );
      })}
    </div>
  );
}
