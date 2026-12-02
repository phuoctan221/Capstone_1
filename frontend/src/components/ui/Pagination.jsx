import { ChevronLeft, ChevronRight } from "lucide-react";
import clsx from "clsx";
import Icon from "./Icon";
import { formatNumber } from "../../lib/format";
import styles from "./DataTable.module.css";

function pageList(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const sorted = [...new Set([1, pages, page, page - 1, page + 1])]
    .filter((p) => p >= 1 && p <= pages)
    .sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
}

/**
 * Page navigation with "from–to / total".
 * @param {{ page: number, pageSize: number, total: number, onChange: (page: number) => void, label?: string }} props
 */
export default function Pagination({ page, pageSize, total, onChange, label = "Phân trang", className }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <nav className={clsx(styles.pager, className)} aria-label={label}>
      <span className="num">
        {formatNumber(from)}–{formatNumber(to)} / {formatNumber(total)}
      </span>
      <div className={styles.pages}>
        <button
          type="button"
          className={styles.page}
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Trang trước"
        >
          <Icon as={ChevronLeft} size={16} />
        </button>
        {pageList(page, pages).map((item, index) =>
          item === "…" ? (
            <span key={`gap-${index}`} className={styles.gap} aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={clsx(styles.page, item === page && styles.current)}
              aria-current={item === page ? "page" : undefined}
              aria-label={`Trang ${item}`}
              onClick={() => onChange(item)}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          className={styles.page}
          onClick={() => onChange(page + 1)}
          disabled={page >= pages}
          aria-label="Trang sau"
        >
          <Icon as={ChevronRight} size={16} />
        </button>
      </div>
    </nav>
  );
}
