import clsx from "clsx";
import { formatNumber } from "../../lib/format";
import styles from "./Progress.module.css";

const clamp = (value, max) => Math.max(0, Math.min(Number(value) || 0, max));

/**
 * Circular progress (daily goal). SVG ring + centred text.
 *
 * @param {object} props
 * @param {number} props.value
 * @param {number} props.max
 * @param {string} props.label Accessible description, e.g. "Mục tiêu hôm nay".
 * @param {any} [props.text] Centre text; defaults to "value/max".
 * @param {number} [props.size=84]
 * @param {string} [props.color='var(--brand)']
 */
export function ProgressRing({ value, max, label, text, size = 84, color = "var(--brand)", className }) {
  const safeMax = Math.max(1, Number(max) || 1);
  const ratio = clamp(value, safeMax) / safeMax;
  const stroke = Math.max(6, Math.round(size * 0.11));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className={clsx(styles.ring, className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${formatNumber(value)} trên ${formatNumber(max)}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--sunken)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className={styles.ringText} aria-hidden="true">
        {text ?? `${formatNumber(value)}/${formatNumber(max)}`}
      </span>
    </div>
  );
}

/**
 * Horizontal bar for a value out of max (role="meter").
 *
 * @param {object} props
 * @param {number} props.value
 * @param {number} [props.max=100]
 * @param {string} props.label Accessible name.
 * @param {string} [props.valueText] Spoken value, e.g. "72 trên 100".
 * @param {'brand'|'marigold'|'meaning'|'spelling'|'context'|'again'|'hard'|'good'|'easy'|'muted'} [props.tone='brand']
 * @param {'sm'|'md'} [props.size='md'] 6 / 8 px tall.
 */
export function Meter({ value, max = 100, label, valueText, tone = "brand", size = "md", className }) {
  const safeMax = Math.max(1, Number(max) || 1);
  const pct = (clamp(value, safeMax) / safeMax) * 100;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={clamp(value, safeMax)}
      aria-valuetext={valueText}
      className={clsx(styles.meter, styles[size], className)}
    >
      <span
        className={styles.fill}
        style={{ width: `${pct}%`, background: `var(--${tone === "muted" ? "line-2" : tone})` }}
      />
    </div>
  );
}

/**
 * One segment per item: done / miss / current / todo (exercise header).
 *
 * @param {object} props
 * @param {Array<'done'|'miss'|'current'|'todo'>} props.items
 * @param {string} [props.label='Tiến độ phiên học']
 */
export function SegmentedProgress({ items, label = "Tiến độ phiên học", className }) {
  const answered = items.filter((item) => item === "done" || item === "miss").length;
  const current = items.indexOf("current");
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={items.length}
      aria-valuenow={answered}
      aria-valuetext={`Đã trả lời ${answered} trên ${items.length} câu${current >= 0 ? `, đang ở câu ${current + 1}` : ""}`}
      className={clsx(styles.segments, className)}
    >
      {items.map((item, index) => (
        <span key={index} className={clsx(styles.segment, styles[item])} />
      ))}
    </div>
  );
}
