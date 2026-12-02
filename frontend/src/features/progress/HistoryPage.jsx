import { useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Pill from "../../components/ui/Pill";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import ErrorCallout from "../../components/ui/ErrorCallout";
import { useToast } from "../../components/ui/Toast";
import { DOMAIN_META, DOMAIN_ORDER, ERROR_TYPE_LABEL, SKILL_META, SKILL_ORDER } from "../../components/learning/meta";
import { useAsync } from "../../hooks/useAsync";
import { fetchAnswerHistory } from "../../services/progressService";
import { formatDateTime, formatNumber, formatSeconds } from "../../lib/format";
import { normalizeApiError } from "../../lib/errors";
import styles from "./HistoryPage.module.css";

const PAGE_SIZE = 20;
const CSV_LIMIT = 2000;

/** Local "YYYY-MM-DD" -> ISO instant at local midnight (end date is exclusive next day). */
function dayStart(value, addDays = 0) {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + addDays);
  return date.toISOString();
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** SCR-20 Lịch sử học. */
export default function HistoryPage() {
  const toast = useToast();
  const [filters, setFilters] = useState({ from: "", to: "", domain: "", skill: "", result: "" });
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const query = {
    dateFrom: dayStart(filters.from),
    dateTo: dayStart(filters.to, 1),
    domain: filters.domain || undefined,
    skill: filters.skill || undefined,
    result: filters.result || undefined,
  };
  const { data, error, loading, reload } = useAsync(
    () => fetchAnswerHistory({ ...query, limit: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE }),
    [filters, page],
    { keepData: true },
  );

  const setFilter = (key, value) => {
    setFilters((old) => ({ ...old, [key]: value }));
    setPage(1);
  };
  const hasFilters = Object.values(filters).some(Boolean);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows = [];
      for (let skip = 0; skip < CSV_LIMIT; skip += 200) {
        const chunk = await fetchAnswerHistory({ ...query, limit: 200, skip });
        rows.push(...(chunk.items || []));
        if (rows.length >= (chunk.total ?? 0) || !chunk.items?.length) break;
      }
      const header = [
        "Thời gian",
        "Từ",
        "Nghĩa",
        "Lĩnh vực",
        "Kỹ năng",
        "Câu trả lời",
        "Đáp án",
        "Kết quả",
        "Loại lỗi",
        "Thời gian trả lời (giây)",
        "Gợi ý",
        "XP",
      ];
      const lines = rows.map((row) =>
        [
          formatDateTime(row.answered_at),
          row.word,
          row.meaning,
          DOMAIN_META[row.domain]?.label || row.domain,
          SKILL_META[row.skill]?.label || row.skill,
          row.submitted_answer,
          row.correct_answer,
          row.is_correct ? "Đúng" : "Sai",
          row.is_correct ? "" : ERROR_TYPE_LABEL[row.error_type] || "",
          row.response_time_ms ? (row.response_time_ms / 1000).toFixed(1).replace(".", ",") : "",
          row.hint_used ? "Có" : "Không",
          row.xp_gained ?? "",
        ]
          .map(csvCell)
          .join(","),
      );
      // BOM so Excel opens Vietnamese text correctly.
      const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `lich-su-hoc-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.show({ tone: "ok", message: `Đã tải ${formatNumber(rows.length)} dòng.` });
    } catch (err) {
      toast.show({ tone: "bad", message: `Chưa tải được CSV. ${normalizeApiError(err).message}` });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Lịch sử học"
        lead="Mọi câu trả lời của bạn, mới nhất trước."
        actions={
          <Button
            iconLeft={<Icon as={Download} size={16} />}
            onClick={exportCsv}
            loading={exporting}
            disabled={!data?.total}
          >
            Tải CSV
          </Button>
        }
      />

      <div className={styles.filters} role="group" aria-label="Bộ lọc lịch sử">
        <Input
          label="Từ ngày"
          type="date"
          size="sm"
          value={filters.from}
          max={filters.to || undefined}
          onChange={(e) => setFilter("from", e.target.value)}
        />
        <Input
          label="Đến ngày"
          type="date"
          size="sm"
          value={filters.to}
          min={filters.from || undefined}
          onChange={(e) => setFilter("to", e.target.value)}
        />
        <Select
          label="Lĩnh vực"
          size="sm"
          value={filters.domain}
          onChange={(e) => setFilter("domain", e.target.value)}
          options={[
            { value: "", label: "Tất cả" },
            ...DOMAIN_ORDER.map((id) => ({ value: id, label: DOMAIN_META[id].label })),
          ]}
        />
        <Select
          label="Kỹ năng"
          size="sm"
          value={filters.skill}
          onChange={(e) => setFilter("skill", e.target.value)}
          options={[
            { value: "", label: "Tất cả" },
            ...SKILL_ORDER.map((id) => ({ value: id, label: SKILL_META[id].label })),
          ]}
        />
        <Select
          label="Kết quả"
          size="sm"
          value={filters.result}
          onChange={(e) => setFilter("result", e.target.value)}
          options={[
            { value: "", label: "Tất cả" },
            { value: "correct", label: "Đúng" },
            { value: "wrong", label: "Sai" },
          ]}
        />
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFilters({ from: "", to: "", domain: "", skill: "", result: "" });
              setPage(1);
            }}
            className={styles.clear}
          >
            Xóa bộ lọc
          </Button>
        )}
      </div>

      {error && <ErrorCallout error={error} onRetry={reload} />}

      <DataTable
        caption="Lịch sử câu trả lời"
        rowKey={(row) => row.id}
        rows={data?.items || []}
        loading={loading && !data}
        page={page}
        total={data?.total ?? 0}
        onPageChange={setPage}
        toolbar={<span className={styles.count}>{data ? `${formatNumber(data.total)} câu trả lời` : " "}</span>}
        empty={
          <EmptyState
            title={hasFilters ? "Không có câu trả lời nào khớp bộ lọc" : "Chưa có lịch sử"}
            description={
              hasFilters
                ? "Thử nới khoảng ngày hoặc bỏ bớt bộ lọc."
                : "Hoàn thành một phiên học để thấy lịch sử tại đây."
            }
          >
            {!hasFilters && (
              <Button variant="primary" to="/learn">
                Bắt đầu học
              </Button>
            )}
          </EmptyState>
        }
        columns={[
          {
            key: "time",
            header: "Thời gian",
            render: (row) => <span className="num">{formatDateTime(row.answered_at)}</span>,
          },
          {
            key: "word",
            header: "Từ",
            render: (row) =>
              row.word ? (
                <Link to={`/vocabulary/${row.vocabulary_id}`} className={styles.hw}>
                  {row.word}
                </Link>
              ) : (
                "—"
              ),
          },
          {
            key: "format",
            header: "Dạng bài",
            render: (row) =>
              SKILL_META[row.skill] ? <Pill tone={row.skill}>{SKILL_META[row.skill].format}</Pill> : "—",
          },
          {
            key: "answer",
            header: "Câu trả lời",
            render: (row) => row.submitted_answer || <span className={styles.muted}>(bỏ qua)</span>,
          },
          {
            key: "result",
            header: "Kết quả",
            render: (row) => <Pill tone={row.is_correct ? "ok" : "bad"}>{row.is_correct ? "Đúng" : "Sai"}</Pill>,
          },
          {
            key: "error",
            header: "Loại lỗi",
            render: (row) => (row.is_correct ? "—" : ERROR_TYPE_LABEL[row.error_type] || "—"),
          },
          {
            key: "rt",
            header: "Thời gian trả lời",
            align: "right",
            render: (row) => (row.response_time_ms ? formatSeconds(row.response_time_ms) : "—"),
          },
          { key: "hint", header: "Gợi ý", render: (row) => (row.hint_used ? "Có" : "Không") },
          {
            key: "xp",
            header: "XP",
            align: "right",
            render: (row) => (row.xp_gained == null ? "—" : `+${formatNumber(row.xp_gained)}`),
          },
        ]}
      />
    </div>
  );
}
