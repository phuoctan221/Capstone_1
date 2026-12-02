import { useState } from "react";
import { Download, Plus, Search, Upload } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import DataTable from "../../components/ui/DataTable";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill, { CefrBadge } from "../../components/ui/Pill";
import ErrorCallout from "../../components/ui/ErrorCallout";
import DomainPill from "../../components/learning/DomainPill";
import { CEFR_LEVELS, DOMAIN_META, DOMAIN_ORDER } from "../../components/learning/meta";
import { useAsync } from "../../hooks/useAsync";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { fetchAdminVocabularies } from "../../services/adminService";
import { formatDate, formatNumber } from "../../lib/format";
import WordEditorDrawer from "./WordEditorDrawer";
import styles from "./admin.module.css";

const PAGE_SIZE = 20;

function downloadCsv(rows) {
  const cell = (value) => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const header = ["word", "meaning", "domain", "level", "part_of_speech", "phonetic", "example", "synonyms"];
  const lines = rows.map((row) =>
    [
      row.word,
      row.meaning,
      row.domain,
      row.level,
      row.part_of_speech,
      row.phonetic,
      row.example,
      (row.synonyms || []).join("; "),
    ]
      .map(cell)
      .join(","),
  );
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `tu-vung-da-chon-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/** SCR-24 Kho từ vựng (admin). */
export default function AdminVocabularyPage() {
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState("");
  const [level, setLevel] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [editing, setEditing] = useState(null); // null | "new" | word
  const query = useDebouncedValue(search, 250);

  const { data, error, loading, reload } = useAsync(
    () =>
      fetchAdminVocabularies({
        page,
        page_size: PAGE_SIZE,
        sort,
        ...(query.trim() && { search: query.trim() }),
        ...(domain && { domain }),
        ...(level && { level }),
      }),
    [page, query, domain, level, sort],
    { keepData: true },
  );
  const rows = data?.items || [];
  const filter = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Từ vựng"
        lead="Kho từ dùng chung cho ba lĩnh vực. Mỗi từ cần đủ dữ liệu để tạo 3 dạng câu hỏi."
        actions={
          <>
            <Button to="/admin/import" iconLeft={<Icon as={Upload} size={16} />}>
              Nhập từ tệp
            </Button>
            <Button variant="primary" iconLeft={<Icon as={Plus} />} onClick={() => setEditing("new")}>
              Thêm từ
            </Button>
          </>
        }
      />
      {error && <ErrorCallout error={error} onRetry={reload} />}
      <DataTable
        caption="Danh sách từ vựng"
        rowKey={(row) => row.id}
        rows={rows}
        loading={loading && !data}
        page={page}
        pageSize={PAGE_SIZE}
        total={data?.total ?? 0}
        onPageChange={setPage}
        selectable
        selected={selected}
        onSelectedChange={setSelected}
        onRowClick={(row) => setEditing(row)}
        empty="Không có từ nào khớp bộ lọc."
        toolbar={
          selected.size ? (
            <div className={styles.toolbar}>
              <strong>Đã chọn {formatNumber(selected.size)} từ</strong>
              <Button
                size="sm"
                iconLeft={<Icon as={Download} size={14} />}
                onClick={() => downloadCsv(rows.filter((row) => selected.has(row.id)))}
              >
                Xuất CSV
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                Bỏ chọn
              </Button>
            </div>
          ) : (
            <div className={styles.toolbar}>
              <Input
                label="Tìm từ"
                labelHidden
                size="sm"
                icon={Search}
                type="search"
                placeholder="Từ hoặc nghĩa…"
                value={search}
                onChange={filter(setSearch)}
                className={styles.grow}
              />
              <Select
                label="Lĩnh vực"
                labelHidden
                size="sm"
                value={domain}
                onChange={filter(setDomain)}
                options={[
                  { value: "", label: "Mọi lĩnh vực" },
                  ...DOMAIN_ORDER.map((id) => ({ value: id, label: DOMAIN_META[id].label })),
                ]}
                className={styles.fixed}
              />
              <Select
                label="Cấp độ"
                labelHidden
                size="sm"
                value={level}
                onChange={filter(setLevel)}
                options={[{ value: "", label: "Mọi cấp độ" }, ...CEFR_LEVELS.map((value) => ({ value, label: value }))]}
                className={styles.fixed}
              />
              <Select
                label="Sắp xếp"
                labelHidden
                size="sm"
                value={sort}
                onChange={filter(setSort)}
                options={[
                  { value: "newest", label: "Mới cập nhật" },
                  { value: "az", label: "A → Z" },
                  { value: "level", label: "Theo cấp độ" },
                ]}
                className={styles.fixed}
              />
              <span className={styles.muted}>{data ? `${formatNumber(data.total)} từ` : ""}</span>
            </div>
          )
        }
        columns={[
          {
            key: "word",
            header: "Từ",
            render: (row) => (
              <span>
                <span className={styles.hw} lang="en">
                  {row.word}
                </span>
                <span className={styles.sub}>
                  {row.part_of_speech && <em>{row.part_of_speech}</em>} {row.phonetic}
                </span>
              </span>
            ),
          },
          { key: "level", header: "CEFR", render: (row) => <CefrBadge level={row.level} /> },
          { key: "domain", header: "Lĩnh vực", render: (row) => <DomainPill domain={row.domain} /> },
          { key: "meaning", header: "Nghĩa", render: (row) => row.meaning },
          {
            key: "items",
            header: "Câu hỏi hợp lệ",
            render: (row) => {
              const count = (row.exercise_skills || []).length;
              return <Pill tone={count === 3 ? "ok" : count ? "warn" : "neutral"}>{count}/3</Pill>;
            },
          },
          { key: "updated", header: "Cập nhật", render: (row) => formatDate(row.updated_at || row.created_at) || "—" },
        ]}
      />
      <WordEditorDrawer
        open={Boolean(editing)}
        word={editing === "new" ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
      />
    </div>
  );
}
