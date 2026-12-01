import clsx from "clsx";
import { RATINGS } from "./meta";
import { useHotkeys } from "../../lib/keyboard";
import styles from "./RatingButtons.module.css";

/**
 * FSRS self-rating: Lại / Khó / Tốt / Dễ (keys 1–4).
 *
 * @param {object} props
 * @param {(rating: 1|2|3|4) => void} props.onRate
 * @param {Record<number, string>} [props.intervals] Predicted next interval per rating
 *   ("10 phút", "3 ngày"…). Hidden when the API does not provide them.
 * @param {boolean} [props.disabled]
 * @param {number} [props.suggested] Rating to highlight as a suggestion.
 * @param {boolean} [props.hotkeys=true]
 */
export default function RatingButtons({ onRate, intervals, disabled = false, suggested, hotkeys = true, className }) {
  const bindings = {};
  RATINGS.forEach((rating) => {
    bindings[String(rating.value)] = () => onRate(rating.value);
  });
  useHotkeys(bindings, { enabled: hotkeys && !disabled });

  return (
    <div className={clsx(styles.rate, className)} role="group" aria-label="Bạn nhớ từ này thế nào?">
      {RATINGS.map((rating) => {
        const interval = intervals?.[rating.value];
        return (
          <button
            key={rating.value}
            type="button"
            className={clsx(styles.button, styles[rating.tone], suggested === rating.value && styles.suggested)}
            onClick={() => onRate(rating.value)}
            disabled={disabled}
            aria-keyshortcuts={String(rating.value)}
          >
            <b>{rating.label}</b>
            <span className={styles.sub}>
              {interval ? interval : rating.hint}
              {suggested === rating.value && <span className={styles.tag}> · gợi ý</span>}
            </span>
            <span className={styles.key} aria-hidden="true">
              {rating.value}
            </span>
          </button>
        );
      })}
    </div>
  );
}
