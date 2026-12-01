import clsx from "clsx";
import { SKILL_META, SKILL_ORDER } from "./meta";
import styles from "./SkillStrip.module.css";

function score(mastery, skill) {
  const value = Number(mastery?.[skill]);
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : null;
}

/**
 * Signature component: Nghĩa / Chính tả / Ngữ cảnh, each with a 0–100 bar and value.
 * Order is always meaning, spelling, context. Colour is paired with the text label.
 *
 * @param {object} props
 * @param {{meaning?: number, spelling?: number, context?: number}} props.mastery
 * @param {string} [props.highlight] Skill id to emphasise (e.g. the weakest).
 * @param {'sm'|'md'} [props.size='sm']
 */
export default function SkillStrip({ mastery, highlight, size = "sm", className }) {
  return (
    <ul className={clsx(styles.strip, styles[size], className)} aria-label="Điểm ba kỹ năng">
      {SKILL_ORDER.map((skill) => {
        const value = score(mastery, skill);
        return (
          <li key={skill} className={clsx(styles.row, styles[skill], highlight === skill && styles.highlight)}>
            <span className={styles.label}>{SKILL_META[skill].label}</span>
            <span className={styles.bar} aria-hidden="true">
              <i style={{ width: `${value ?? 0}%` }} />
            </span>
            <b className={styles.value}>
              {value === null ? "—" : Math.round(value)}
              <span className="sr-only"> trên 100</span>
            </b>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Compact variant: three mini vertical bars (lesson word lists, tables).
 * @param {{ mastery: object, low?: number, className?: string }} props
 *   Bars under `low` (default 40) are dimmed.
 */
export function TriSkill({ mastery, low = 40, className }) {
  const text = SKILL_ORDER.map((skill) => {
    const value = score(mastery, skill);
    return `${SKILL_META[skill].label} ${value === null ? "chưa có" : Math.round(value)}`;
  }).join(", ");
  return (
    <span className={clsx(styles.tri, className)} role="img" aria-label={text} title={text}>
      {SKILL_ORDER.map((skill) => {
        const value = score(mastery, skill) ?? 0;
        return (
          <i
            key={skill}
            className={clsx(styles[`tri-${skill}`], value < low && styles.low)}
            style={{ height: `${Math.max(12, value)}%` }}
          />
        );
      })}
    </span>
  );
}
