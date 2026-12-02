import { useRef, useState } from "react";
import { Download, FileUp, RotateCcw, Upload } from "lucide-react";
import clsx from "clsx";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader, StatCard } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill from "../../components/ui/Pill";
import Tabs from "../../components/ui/Tabs";
import Callout from "../../components/ui/Callout";
import DataTable from "../../components/ui/DataTable";
import { Meter } from "../../components/ui/Progress";
import { CEFR_LEVELS, domainMeta } from "../../components/learning/meta";
import api from "../../services/api";
import { createAdminVocabulary } from "../../services/adminService";
import { csvToObjects, downloadCsv } from "../../lib/csv";
import { normalizeApiError } from "../../lib/errors";
import { formatNumber } from "../../lib/format";
import styles from "./AdminImportPage.module.css";

const COLUMNS = ["word", "meaning", "domain", "level", "part_of_speech", "phonetic", "example", "synonyms"];
const SAMPLE = [
  ["latency", "độ trễ", "technology", "B1", "noun", "/ˈleɪtənsi/", "Network latency slowed down the app.", "delay"],
  ["invoice", "hóa đơn", "business", "A2", "noun", "/ˈɪnvɔɪs/", "Please send the invoice by Friday.", "bill"],
];
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 2000;
const STEPS = ["Tải tệp lên", "Kiểm tra", "Nhập vào kho"];

const containsWord = (sentence, word) => {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, "iu").test(sentence);
};

function validate(records) {
  const seen = new Map();
  return records.map((record, index) => {
    const line = index + 2; // header is line 1
    const word = record.word || "";
    const issues = [];
    if (!word) issues.push("Thiếu từ");
    if (!record.meaning) issues.push("Thiếu nghĩa");
    const domain = domainMeta(record.domain)?.id;
    if (!domain) issues.push(`Lĩnh vực “${record.domain || ""}” không hợp lệ`);
    const level = String(record.level || "").toUpperCase();
    if (!CEFR_LEVELS.includes(level)) issues.push(`Cấp độ “${record.level || ""}” không hợp lệ`);
    if (record.example && word && !containsWord(record.example, word)) issues.push("Câu ví dụ không chứa từ");
    const key = word.toLowerCase();
    let status = issues.length ? "invalid" : "valid";
    let reason = issues.join("; ");
    if (status === "valid" && seen.has(key)) {
      status = "duplicate";
      reason = `Trùng dòng ${seen.get(key)} trong tệp`;
    }
    if (key && !seen.has(key)) seen.set(key, line);
    return { line, record: { ...record, domain, level }, status, reason };
  });
}

/** SCR-27 Nhập dữ liệu (admin): upload → validate → import via the existing create API. */
export default function AdminImportPage() {
  const inputRef = useRef(null);
  const [step, setStep] = useState(0);
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState([]);
  const [tab, setTab] = useState("valid");
  const [problem, setProblem] = useState(null);
  const [checking, setChecking] = useState(false);
  const [progress, setProgress] = useState(null); // { done, ok, failed: [] }
  const [dragging, setDragging] = useState(false);

  const reset = () => {
    setStep(0);
    setFile(null);
    setRows([]);
    setProblem(null);
    setProgress(null);
  };

  const readFile = async (picked) => {
    setProblem(null);
    if (!picked) return;
    if (!/\.csv$/i.test(picked.name))
      return setProblem("Chọn tệp .csv (UTF-8). Có thể xuất từ Excel bằng “CSV UTF-8”.");
    if (picked.size > MAX_BYTES) return setProblem("Tệp lớn hơn 2 MB. Chia nhỏ tệp rồi nhập từng phần.");
    setChecking(true);
    try {
      const records = csvToObjects(await picked.text());
      if (!records.length) throw new Error("Tệp không có dòng dữ liệu nào.");
      if (records.length > MAX_ROWS) throw new Error(`Tệp có ${records.length} dòng, tối đa ${MAX_ROWS} dòng mỗi lần.`);
      const missing = ["word", "meaning", "domain", "level"].filter((key) => !(key in records[0]));
      if (missing.length) throw new Error(`Thiếu cột bắt buộc: ${missing.join(", ")}. Dùng tệp mẫu để đúng định dạng.`);
      const checked = validate(records);
      // Words that already exist in the shared bank (read-only lookup).
      const candidates = checked.filter((row) => row.status === "valid").map((row) => row.record.word);
      if (candidates.length) {
        const { data } = await api.post("/admin/vocabularies/lookup", { words: candidates });
        const existing = new Set((data.existing || []).map((word) => word.toLowerCase()));
        checked.forEach((row) => {
          if (row.status === "valid" && existing.has(row.record.word.toLowerCase())) {
            row.status = "duplicate";
            row.reason = "Đã có trong kho";
          }
        });
      }
      setFile(picked);
      setRows(checked);
      setTab(checked.some((row) => row.status === "valid") ? "valid" : "invalid");
      setStep(1);
    } catch (error) {
      setProblem(error.response ? normalizeApiError(error).message : error.message);
    } finally {
      setChecking(false);
    }
  };

  const valid = rows.filter((row) => row.status === "valid");
  const invalid = rows.filter((row) => row.status === "invalid");
  const duplicate = rows.filter((row) => row.status === "duplicate");

  const runImport = async () => {
    setStep(2);
    const state = { done: 0, ok: 0, failed: [] };
    setProgress({ ...state });
    const queue = [...valid];
    const worker = async () => {
      while (queue.length) {
        const row = queue.shift();
        const r = row.record;
        try {
          await createAdminVocabulary({
            word: r.word,
            meaning: r.meaning,
            domain: r.domain,
            topic: r.domain,
            level: r.level,
            part_of_speech: r.part_of_speech || "",
            phonetic: r.phonetic || "",
            example: r.example || "",
            synonyms: (r.synonyms || "")
              .split(/[;|]/)
              .map((s) => s.trim())
              .filter(Boolean),
          });
          state.ok += 1;
        } catch (error) {
          state.failed.push({ ...row, reason: normalizeApiError(error).message });
        }
        state.done += 1;
        setProgress({ ...state, failed: [...state.failed] });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  };

  const reportRows = (list) =>
    list.map((row) => [
      row.line,
      row.record.word,
      row.record.meaning,
      row.record.domain || "",
      row.record.level || "",
      row.status,
      row.reason,
    ]);
  const shown = { valid, invalid, duplicate }[tab];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Nhập dữ liệu"
        lead="Nhập nhiều từ cùng lúc từ tệp CSV. Hệ thống kiểm tra từng dòng trước khi ghi vào kho."
        crumbs={[{ label: "Từ vựng", to: "/admin/vocabulary" }, { label: "Nhập dữ liệu" }]}
        actions={
          <Button
            iconLeft={<Icon as={Download} size={16} />}
            onClick={() => downloadCsv("mau-nhap-tu-vung.csv", COLUMNS, SAMPLE)}
          >
            Tải tệp mẫu
          </Button>
        }
      />
      <ol className={styles.stepper} aria-label="Các bước nhập dữ liệu">
        {STEPS.map((label, index) => (
          <li
            key={label}
            className={clsx(index < step && styles.done, index === step && styles.current)}
            aria-current={index === step ? "step" : undefined}
          >
            <span>{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <Card>
          <label
            className={clsx(styles.drop, dragging && styles.dropOn)}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              readFile(event.dataTransfer.files?.[0]);
            }}
          >
            <Icon as={FileUp} size={32} />
            <strong>Kéo tệp CSV vào đây hoặc chọn tệp</strong>
            <span className={styles.muted}>
              UTF-8, tối đa 2 MB và {formatNumber(MAX_ROWS)} dòng. Cột bắt buộc: word, meaning, domain, level.
            </span>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(event) => readFile(event.target.files?.[0])}
            />
            <Button
              variant="primary"
              iconLeft={<Icon as={Upload} size={16} />}
              loading={checking}
              onClick={() => inputRef.current?.click()}
            >
              Chọn tệp
            </Button>
          </label>
          {problem && (
            <Callout tone="bad" live>
              {problem}
            </Callout>
          )}
        </Card>
      )}

      {step >= 1 && (
        <>
          <Card aria-labelledby="file-summary">
            <CardHeader
              id="file-summary"
              title={file?.name}
              subtitle={`${formatNumber(rows.length)} dòng dữ liệu`}
              action={
                step === 1 && (
                  <Button size="sm" variant="ghost" iconLeft={<Icon as={RotateCcw} size={14} />} onClick={reset}>
                    Chọn tệp khác
                  </Button>
                )
              }
            />
            <div className={styles.stats}>
              <StatCard label="Hợp lệ" value={formatNumber(valid.length)} />
              <StatCard label="Lỗi" value={formatNumber(invalid.length)} />
              <StatCard label="Trùng" value={formatNumber(duplicate.length)} />
            </div>
            <Meter
              value={valid.length}
              max={Math.max(1, rows.length)}
              label="Tỉ lệ dòng hợp lệ"
              valueText={`${valid.length} trên ${rows.length} dòng`}
            />
          </Card>

          {step === 1 && (
            <DataTable
              caption="Báo cáo kiểm tra"
              rowKey={(row) => row.line}
              rows={shown}
              empty="Không có dòng nào trong nhóm này."
              toolbar={
                <div className={styles.toolbar}>
                  <Tabs
                    label="Nhóm dòng"
                    value={tab}
                    onChange={setTab}
                    tabs={[
                      { id: "valid", label: "Hợp lệ", count: valid.length },
                      { id: "invalid", label: "Lỗi", count: invalid.length },
                      { id: "duplicate", label: "Trùng", count: duplicate.length },
                    ]}
                  />
                  <Button
                    size="sm"
                    iconLeft={<Icon as={Download} size={14} />}
                    onClick={() =>
                      downloadCsv(
                        "bao-cao-kiem-tra.csv",
                        ["line", "word", "meaning", "domain", "level", "status", "reason"],
                        reportRows([...invalid, ...duplicate, ...valid]),
                      )
                    }
                  >
                    Tải báo cáo CSV
                  </Button>
                </div>
              }
              columns={[
                { key: "line", header: "Dòng", align: "right", render: (row) => row.line },
                { key: "word", header: "Từ", render: (row) => <span lang="en">{row.record.word || "—"}</span> },
                { key: "meaning", header: "Nghĩa", render: (row) => row.record.meaning || "—" },
                { key: "domain", header: "Lĩnh vực", render: (row) => domainMeta(row.record.domain)?.short || "—" },
                { key: "level", header: "CEFR", render: (row) => row.record.level || "—" },
                {
                  key: "status",
                  header: "Kết quả",
                  render: (row) => (
                    <Pill tone={row.status === "valid" ? "ok" : row.status === "invalid" ? "bad" : "warn"}>
                      {row.status === "valid" ? "Hợp lệ" : row.reason}
                    </Pill>
                  ),
                },
              ]}
            />
          )}

          {step === 1 && (
            <div className={styles.actions}>
              <Button onClick={reset}>Hủy</Button>
              <Button variant="primary" disabled={!valid.length} onClick={runImport}>
                Nhập {formatNumber(valid.length)} dòng hợp lệ
              </Button>
            </div>
          )}

          {step === 2 && progress && (
            <Card aria-labelledby="import-title">
              <CardHeader
                id="import-title"
                title={progress.done < valid.length ? "Đang nhập…" : "Đã nhập xong"}
                subtitle={`${formatNumber(progress.done)}/${formatNumber(valid.length)} dòng`}
              />
              <Meter
                value={progress.done}
                max={Math.max(1, valid.length)}
                label="Tiến độ nhập"
                valueText={`${progress.done} trên ${valid.length}`}
              />
              {progress.done >= valid.length && (
                <Callout tone={progress.failed.length ? "warn" : "ok"} live>
                  Đã thêm {formatNumber(progress.ok)} từ vào kho.
                  {progress.failed.length
                    ? ` ${formatNumber(progress.failed.length)} dòng không nhập được (xem bảng dưới).`
                    : ""}
                </Callout>
              )}
              {progress.failed.length > 0 && (
                <ul className={styles.failed}>
                  {progress.failed.map((row) => (
                    <li key={row.line}>
                      Dòng {row.line} · <b lang="en">{row.record.word}</b>: {row.reason}
                    </li>
                  ))}
                </ul>
              )}
              {progress.done >= valid.length && (
                <div className={styles.actions}>
                  <Button onClick={reset}>Nhập tệp khác</Button>
                  <Button variant="primary" to="/admin/vocabulary">
                    Xem kho từ
                  </Button>
                </div>
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
