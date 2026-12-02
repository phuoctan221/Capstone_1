import { formatDate, formatNumber } from "../../lib/format";
import styles from "./charts.module.css";

// Sequential single-hue ramp (brand green), light -> dark; 0 = empty cell.
const RAMP = ["var(--sunken)", "#CDEBDD", "#8CCBB2", "#2E8A6B", "#0A5C43"];

function level(value, max) {
  if (!value) return 0;
  return Math.min(4, Math.max(1, Math.ceil((value / Math.max(1, max)) * 4)));
}

/**
 * Calendar heatmap: one column per week (Mon–Sun), one cell per day.
 * @param {{ days: Array<{date: string, value: number}>, unit?: string }} props
 */
export default function Heatmap({ days, unit = "lượt" }) {
  if (!days.length) return null;
  const max = Math.max(...days.map((day) => day.value));
  const first = new Date(`${days[0].date}T00:00:00`);
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const cells = [...Array(lead).fill(null), ...days];
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <div className={styles.heatWrap}>
      <div className={styles.heatDays} aria-hidden="true">
        {["T2", "", "T4", "", "T6", "", "CN"].map((label, index) => (
          <span key={index}>{label}</span>
        ))}
      </div>
      <div className={styles.heat}>
        {weeks.map((week, w) => (
          <div key={w} className={styles.heatCol}>
            {week.map((day, d) =>
              day ? (
                <span
                  key={day.date}
                  className={styles.heatCell}
                  style={{ background: RAMP[level(day.value, max)] }}
                  title={`${formatDate(`${day.date}T00:00:00`)}: ${formatNumber(day.value)} ${unit}`}
                />
              ) : (
                <span key={`pad-${d}`} className={styles.heatPad} />
              ),
            )}
          </div>
        ))}
      </div>
      <div className={styles.heatLegend}>
        <span>Ít</span>
        {RAMP.map((color) => (
          <span key={color} className={styles.heatCell} style={{ background: color }} />
        ))}
        <span>Nhiều</span>
      </div>
    </div>
  );
}
