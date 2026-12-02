import { useEffect, useRef, useState } from "react";
import styles from "./charts.module.css";

const PAD = { top: 12, right: 76, bottom: 26, left: 32 };

function useWidth(ref) {
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const update = () => setWidth(Math.max(280, node.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/**
 * Multi-series line chart on a fixed 0–max scale with a crosshair tooltip and
 * end labels (direct labels for ≤ 4 series). Null values break the line.
 *
 * @param {object} props
 * @param {string[]} props.labels X labels (one per point).
 * @param {Array<{id: string, label: string, color: string, values: Array<number|null>}>} props.series
 * @param {number} [props.max=100]
 * @param {number} [props.height=220]
 * @param {(value: number) => string} [props.format]
 */
export default function LineChart({ labels, series, max = 100, height = 220, format = (v) => String(Math.round(v)) }) {
  const ref = useRef(null);
  const width = useWidth(ref);
  const [hover, setHover] = useState(null);
  const count = labels.length;
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const x = (index) => PAD.left + (count <= 1 ? plotW / 2 : (index / (count - 1)) * plotW);
  const y = (value) => PAD.top + plotH - (Math.max(0, Math.min(max, value)) / max) * plotH;

  const pathFor = (values) => {
    let d = "";
    let pen = false;
    values.forEach((value, index) => {
      if (value === null || value === undefined) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const lastPoint = (values) => {
    for (let index = values.length - 1; index >= 0; index -= 1) {
      if (values[index] !== null && values[index] !== undefined) return { index, value: values[index] };
    }
    return null;
  };

  // Spread end labels so they never overlap (min 14 px apart).
  const ends = series
    .map((item) => ({ item, point: lastPoint(item.values) }))
    .filter((entry) => entry.point)
    .map((entry) => ({ ...entry, labelY: y(entry.point.value) }))
    .sort((a, b) => a.labelY - b.labelY);
  for (let i = 1; i < ends.length; i += 1) {
    if (ends[i].labelY - ends[i - 1].labelY < 14) ends[i].labelY = ends[i - 1].labelY + 14;
  }
  // Keep the stack inside the plot: shift it up when it runs past the x axis.
  const overflow = ends.length ? ends[ends.length - 1].labelY - (PAD.top + plotH - 4) : 0;
  if (overflow > 0) ends.forEach((entry) => (entry.labelY -= overflow));

  const onMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const ratio = (px - PAD.left) / Math.max(1, plotW);
    const index = Math.round(ratio * (count - 1));
    setHover(index >= 0 && index < count ? index : null);
  };

  const xTicks = count <= 8 ? labels.map((_, i) => i) : [0, Math.round((count - 1) / 2), count - 1];

  return (
    <div ref={ref} className={styles.lineWrap}>
      <svg width={width} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="presentation">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={PAD.left + plotW} y1={y(max * t)} y2={y(max * t)} className={styles.gridLine} />
            <text x={PAD.left - 6} y={y(max * t) + 4} textAnchor="end" className={styles.axisText}>
              {format(max * t)}
            </text>
          </g>
        ))}
        {xTicks.map((index) => (
          <text key={index} x={x(index)} y={height - 6} textAnchor="middle" className={styles.axisText}>
            {labels[index]}
          </text>
        ))}
        {series.map((item) => (
          <g key={item.id}>
            <path
              d={pathFor(item.values)}
              fill="none"
              stroke={item.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Days without data break the line; dots keep isolated points visible. */}
            {item.values.map((value, index) =>
              value === null || value === undefined ? null : (
                <circle key={index} cx={x(index)} cy={y(value)} r={2.5} fill={item.color} />
              ),
            )}
          </g>
        ))}
        {ends.map(({ item, point, labelY }) => (
          <g key={item.id}>
            <circle
              cx={x(point.index)}
              cy={y(point.value)}
              r={4}
              fill={item.color}
              stroke="var(--surface)"
              strokeWidth={2}
            />
            <text x={x(point.index) + 8} y={labelY + 4} className={styles.endLabel}>
              {item.label} {format(point.value)}
            </text>
          </g>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} className={styles.crosshair} />
            {series.map((item) =>
              item.values[hover] === null || item.values[hover] === undefined ? null : (
                <circle
                  key={item.id}
                  cx={x(hover)}
                  cy={y(item.values[hover])}
                  r={4}
                  fill={item.color}
                  stroke="var(--surface)"
                  strokeWidth={2}
                />
              ),
            )}
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className={styles.lineTooltip} style={{ left: Math.min(width - 170, Math.max(0, x(hover) + 10)) }}>
          <strong>{labels[hover]}</strong>
          {series.map((item) => (
            <span key={item.id}>
              <i style={{ background: item.color }} />
              {item.label}:{" "}
              {item.values[hover] === null || item.values[hover] === undefined ? "—" : format(item.values[hover])}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
