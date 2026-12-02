import { useState } from "react";
import clsx from "clsx";
import { formatNumber } from "../../lib/format";
import styles from "./charts.module.css";

/**
 * Single-series vertical bars (one hue; the highlighted bar is darker).
 * Each bar shows its value on top and a tooltip on hover.
 *
 * @param {object} props
 * @param {Array<{key: string, label: string, value: number, tooltip?: string, highlight?: boolean}>} props.data
 * @param {number} [props.height=150] Plot height in px.
 * @param {string} [props.unit] Appended in tooltips, e.g. "từ".
 */
export default function BarChart({ data, height = 150, unit = "" }) {
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...data.map((item) => Number(item.value) || 0));
  const ticks = [max, Math.round(max / 2), 0];
  return (
    <div className={styles.bars} style={{ "--plot-h": `${height}px` }}>
      <div className={styles.yAxis}>
        {ticks.map((tick, index) => (
          <span key={index}>{formatNumber(tick)}</span>
        ))}
      </div>
      <div className={styles.plot}>
        <div className={styles.grid}>
          {ticks.map((_, index) => (
            <span key={index} />
          ))}
        </div>
        <div className={styles.columns}>
          {data.map((item, index) => {
            const value = Number(item.value) || 0;
            const pct = (value / max) * 100;
            return (
              <div
                key={item.key}
                className={styles.column}
                onMouseEnter={() => setActive(index)}
                onMouseLeave={() => setActive(null)}
              >
                <div className={styles.barArea}>
                  <span className={styles.barValue} style={{ bottom: `calc(${pct}% + 4px)` }}>
                    {formatNumber(value)}
                  </span>
                  <span
                    className={clsx(styles.bar, item.highlight && styles.barStrong)}
                    style={{ height: value ? `max(${pct}%, 3px)` : 0 }}
                  />
                  {active === index && (
                    <span className={styles.tooltip} style={{ bottom: `calc(${pct}% + 26px)` }}>
                      {item.tooltip || `${item.label}: ${formatNumber(value)}${unit ? ` ${unit}` : ""}`}
                    </span>
                  )}
                </div>
                <span className={clsx(styles.xLabel, item.highlight && styles.xLabelStrong)}>{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
