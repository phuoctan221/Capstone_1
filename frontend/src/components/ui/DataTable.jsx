import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import clsx from "clsx";
import Icon from "./Icon";
import Skeleton from "./Skeleton";
import { formatNumber } from "../../lib/format";
import styles from "./DataTable.module.css";

/**
 * @typedef {object} Column
 * @property {string} key
 * @property {any} header
 * @property {(row: any) => any} [render] Defaults to `row[key]`.
 * @property {'left'|'right'|'center'} [align] Numbers: 'right' (tabular figures).
 * @property {boolean} [sortable]
 * @property {(row: any) => any} [sortValue] Defaults to `row[key]`.
 * @property {string|number} [width]
 * @property {boolean} [srHeader] Hide the header text visually (e.g. action columns).
 */

function compare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined || a === "") return 1;
  if (b === null || b === undefined || b === "") return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "vi", { numeric: true, sensitivity: "base" });
}

function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const list = new Set([1, pages, page, page - 1, page + 1]);
  const sorted = [...list].filter((p) => p >= 1 && p <= pages).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/**
 * Table with sticky header, optional selection, sorting and pagination (20/page).
 * Client mode: pass all `rows`. Server mode: pass `total`, `page`, `onPageChange`
 * (and `sort` + `onSortChange` for server sorting).
 *
 * @param {object} props
 * @param {Column[]} props.columns
 * @param {any[]} props.rows
 * @param {(row: any) => string} props.rowKey
 * @param {string} props.caption Accessible table name (visually hidden).
 * @param {boolean} [props.loading] Shows skeleton rows.
 * @param {any} [props.empty] Content when there are no rows.
 * @param {boolean} [props.selectable]
 * @param {Set<string>} [props.selected]
 * @param {(next: Set<string>) => void} [props.onSelectedChange]
 * @param {{key: string, dir: 'asc'|'desc'}} [props.sort]
 * @param {(sort: {key: string, dir: 'asc'|'desc'}) => void} [props.onSortChange]
 * @param {number} [props.pageSize=20]
 * @param {number} [props.page]
 * @param {number} [props.total]
 * @param {(page: number) => void} [props.onPageChange]
 * @param {any} [props.toolbar] Rendered above the table inside the card.
 * @param {(row: any) => void} [props.onRowClick]
 */
export default function DataTable({
  columns,
  rows,
  rowKey,
  caption,
  loading = false,
  empty,
  selectable = false,
  selected,
  onSelectedChange,
  sort: sortProp,
  onSortChange,
  pageSize = 20,
  page: pageProp,
  total,
  onPageChange,
  toolbar,
  onRowClick,
  className,
}) {
  const [innerSort, setInnerSort] = useState(null);
  const [innerPage, setInnerPage] = useState(1);
  const serverPaging = Number.isFinite(total);
  const sort = sortProp ?? innerSort;
  const page = pageProp ?? innerPage;

  const sortedRows = useMemo(() => {
    if (!sort || onSortChange) return rows;
    const column = columns.find((col) => col.key === sort.key);
    if (!column) return rows;
    const getter = column.sortValue || ((row) => row[column.key]);
    const list = [...rows].sort((a, b) => compare(getter(a), getter(b)));
    return sort.dir === "desc" ? list.reverse() : list;
  }, [rows, sort, columns, onSortChange]);

  const count = serverPaging ? total : sortedRows.length;
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const safePage = Math.min(page, pages);
  const visible = serverPaging ? sortedRows : sortedRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const setPage = (next) => {
    if (onPageChange) onPageChange(next);
    else setInnerPage(next);
  };

  const toggleSort = (key) => {
    const next = sort?.key === key ? { key, dir: sort.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" };
    if (onSortChange) onSortChange(next);
    else setInnerSort(next);
    if (!serverPaging) setInnerPage(1);
  };

  const visibleKeys = visible.map(rowKey);
  const allChecked = selectable && visibleKeys.length > 0 && visibleKeys.every((key) => selected?.has(key));
  const someChecked = selectable && visibleKeys.some((key) => selected?.has(key));

  const toggleAll = () => {
    const next = new Set(selected);
    if (allChecked) visibleKeys.forEach((key) => next.delete(key));
    else visibleKeys.forEach((key) => next.add(key));
    onSelectedChange?.(next);
  };
  const toggleRow = (key) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onSelectedChange?.(next);
  };

  const colCount = columns.length + (selectable ? 1 : 0);
  const from = count ? (safePage - 1) * pageSize + 1 : 0;
  const to = Math.min(safePage * pageSize, count);

  return (
    <div className={clsx(styles.card, className)}>
      {toolbar && <div className={styles.toolbar}>{toolbar}</div>}
      {/* Scrollable region must be keyboard-reachable (WCAG 2.1.1). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className={styles.scroll} role="region" aria-label={caption} tabIndex={0}>
        <table className={styles.table} aria-busy={loading || undefined}>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {selectable && (
                <th scope="col" className={styles.checkCell}>
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả dòng trên trang"
                    checked={allChecked}
                    ref={(node) => {
                      if (node) node.indeterminate = !allChecked && someChecked;
                    }}
                    onChange={toggleAll}
                    disabled={!visibleKeys.length}
                  />
                </th>
              )}
              {columns.map((column) => {
                const active = sort?.key === column.key;
                const ariaSort = active
                  ? sort.dir === "asc"
                    ? "ascending"
                    : "descending"
                  : column.sortable
                    ? "none"
                    : undefined;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={ariaSort}
                    style={{ width: column.width, textAlign: column.align }}
                    className={clsx(column.align === "right" && styles.right)}
                  >
                    {column.sortable ? (
                      <button type="button" className={styles.sortButton} onClick={() => toggleSort(column.key)}>
                        <span className={column.srHeader ? "sr-only" : undefined}>{column.header}</span>
                        <Icon
                          as={active ? (sort.dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown}
                          size={14}
                          className={clsx(styles.sortIcon, active && styles.sortActive)}
                        />
                      </button>
                    ) : (
                      <span className={column.srHeader ? "sr-only" : undefined}>{column.header}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: Math.min(pageSize, 6) }, (_, index) => (
                <tr key={`skeleton-${index}`} aria-hidden="true">
                  {Array.from({ length: colCount }, (__, cell) => (
                    <td key={cell}>
                      <Skeleton height={14} width={cell === 0 ? "70%" : "50%"} />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading && visible.length === 0 && (
              <tr>
                <td colSpan={colCount} className={styles.emptyCell}>
                  {empty || "Không có dữ liệu."}
                </td>
              </tr>
            )}
            {!loading &&
              visible.map((row) => {
                const key = rowKey(row);
                const isSelected = selectable && selected?.has(key);
                return (
                  <tr
                    key={key}
                    className={clsx(isSelected && styles.selected, onRowClick && styles.clickable)}
                    onClick={
                      onRowClick
                        ? (event) => {
                            if (event.target.closest("a,button,input,select,textarea,label")) return;
                            onRowClick(row);
                          }
                        : undefined
                    }
                  >
                    {selectable && (
                      <td className={styles.checkCell}>
                        <input
                          type="checkbox"
                          aria-label="Chọn dòng"
                          checked={Boolean(isSelected)}
                          onChange={() => toggleRow(key)}
                        />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={clsx(
                          column.align === "right" && styles.right,
                          column.align === "center" && styles.center,
                        )}
                      >
                        {column.render ? column.render(row) : row[column.key]}
                      </td>
                    ))}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {count > pageSize && (
        <nav className={styles.pager} aria-label="Phân trang">
          <span className="num">
            {formatNumber(from)}–{formatNumber(to)} / {formatNumber(count)}
          </span>
          <div className={styles.pages}>
            <button
              type="button"
              className={styles.page}
              onClick={() => setPage(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="Trang trước"
            >
              <Icon as={ChevronLeft} size={16} />
            </button>
            {pageList(safePage, pages).map((item, index) =>
              item === "…" ? (
                <span key={`gap-${index}`} className={styles.gap} aria-hidden="true">
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  className={clsx(styles.page, item === safePage && styles.current)}
                  aria-current={item === safePage ? "page" : undefined}
                  aria-label={`Trang ${item}`}
                  onClick={() => setPage(item)}
                >
                  {item}
                </button>
              ),
            )}
            <button
              type="button"
              className={styles.page}
              onClick={() => setPage(safePage + 1)}
              disabled={safePage >= pages}
              aria-label="Trang sau"
            >
              <Icon as={ChevronRight} size={16} />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
