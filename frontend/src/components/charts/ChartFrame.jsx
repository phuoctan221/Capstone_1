import clsx from "clsx";
import styles from "./charts.module.css";

/**
 * Wraps a chart with its accessible text summary and an optional table view.
 *
 * @param {object} props
 * @param {string} props.summary One or two sentences describing what the chart shows.
 * @param {{ columns: string[], rows: Array<Array<any>> }} [props.table] Same data as a table.
 * @param {any} [props.legend]
 */
export default function ChartFrame({ summary, table, legend, className, children }) {
  return (
    <figure className={clsx(styles.figure, className)}>
      {legend && <div className={styles.legend}>{legend}</div>}
      <div aria-hidden="true">{children}</div>
      <figcaption className="sr-only">{summary}</figcaption>
      {table && table.rows.length > 0 && (
        <details className={styles.tableToggle}>
          <summary>Xem dạng bảng</summary>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  {table.columns.map((column) => (
                    <th key={column} scope="col">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, index) => (
                  <tr key={index}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}

/** Legend entry: swatch + text label (identity is never colour alone). */
export function LegendItem({ color, label, shape = "square" }) {
  return (
    <span className={styles.legendItem}>
      <span className={clsx(styles.swatch, shape === "line" && styles.swatchLine)} style={{ background: color }} />
      {label}
    </span>
  );
}
