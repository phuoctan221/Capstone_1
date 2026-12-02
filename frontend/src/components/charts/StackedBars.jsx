import { formatNumber } from "../../lib/format";
import styles from "./charts.module.css";

/**
 * Horizontal stacked bars, one row per category, 2 px gaps between segments.
 *
 * @param {object} props
 * @param {Array<{id: string, label: string, color: string}>} props.segments
 * @param {Array<{id: string, label: any, values: Record<string, number>, total?: number}>} props.rows
 *   `total` is the full bar length (e.g. words in the domain); defaults to the sum.
 */
export default function StackedBars({ segments, rows }) {
  return (
    <div className={styles.stackList}>
      {rows.map((row) => {
        const sum = segments.reduce((acc, seg) => acc + (Number(row.values[seg.id]) || 0), 0);
        const total = Math.max(sum, Number(row.total) || 0, 1);
        return (
          <div key={row.id} className={styles.stackRow}>
            <span className={styles.stackLabel}>{row.label}</span>
            <span className={styles.stackTrack}>
              {segments.map((seg) => {
                const value = Number(row.values[seg.id]) || 0;
                if (!value) return null;
                return (
                  <span
                    key={seg.id}
                    className={styles.stackSeg}
                    style={{ width: `${(value / total) * 100}%`, background: seg.color }}
                    title={`${seg.label}: ${formatNumber(value)}`}
                  />
                );
              })}
            </span>
            <span className={styles.stackValue}>
              {formatNumber(sum)}
              {row.total ? <small> / {formatNumber(row.total)}</small> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
