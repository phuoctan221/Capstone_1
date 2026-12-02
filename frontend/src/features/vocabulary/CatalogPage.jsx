import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SearchX, X } from "lucide-react";
import clsx from "clsx";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import EmptyState from "../../components/ui/EmptyState";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import Pagination from "../../components/ui/Pagination";
import WordEntry from "../../components/learning/WordEntry";
import { CEFR_LEVELS, DOMAIN_META, DOMAIN_ORDER, WORD_STATUS } from "../../components/learning/meta";
import { useAsync } from "../../hooks/useAsync";
import { fetchVocabularies } from "../../services/vocabularyService";
import { formatNumber } from "../../lib/format";
import styles from "./CatalogPage.module.css";

const PAGE_SIZE = 20;
const SORTS = [
  { value: "newest", label: "Mới thêm" },
  { value: "az", label: "A → Z" },
  { value: "za", label: "Z → A" },
  { value: "level", label: "Theo cấp độ" },
];

/** SCR-09 Kho từ vựng. Filters live in the URL (shareable, back button works). */
export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const domain = params.get("domain") || "";
  const level = params.get("level") || "";
  const status = params.get("status") || "";
  const sort = params.get("sort") || "newest";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(q);

  const update = (changes, resetPage = true) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    if (resetPage) next.delete("page");
    setParams(next, { replace: true });
  };

  // Typing updates the URL after 250 ms of quiet; URL changes (Ctrl+K search) update the box.
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (search.trim() === q) return undefined;
    const timer = setTimeout(() => update({ q: search.trim() }), 250);
    return () => clearTimeout(timer);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, error, loading, reload } = useAsync(
    () =>
      fetchVocabularies({
        page,
        page_size: PAGE_SIZE,
        ...(q && { search: q }),
        ...(domain && { domain }),
        ...(level && { level }),
        ...(status && { status }),
        sort,
        with_state: true,
        with_facets: true,
      }),
    [q, domain, level, status, sort, page],
    { keepData: true },
  );

  const facets = data?.facets?.domains || {};
  const chips = [
    q && { key: "q", label: `“${q}”` },
    domain && { key: "domain", label: DOMAIN_META[domain]?.label || domain },
    level && { key: "level", label: `Cấp độ ${level}` },
    status && { key: "status", label: WORD_STATUS[status]?.label || status },
  ].filter(Boolean);
  const clearAll = () => {
    setSearch("");
    setParams(new URLSearchParams(sort !== "newest" ? { sort } : {}), { replace: true });
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Kho từ vựng" lead="Tra cứu toàn bộ từ của ba lĩnh vực, kèm điểm ba kỹ năng của bạn." />
      <div className={styles.layout}>
        <aside className={styles.filters} aria-label="Bộ lọc">
          <fieldset className={styles.group}>
            <legend>Lĩnh vực</legend>
            {[
              { id: "", label: "Tất cả lĩnh vực" },
              ...DOMAIN_ORDER.map((id) => ({ id, label: DOMAIN_META[id].label })),
            ].map((item) => (
              <label key={item.id || "all"} className={clsx(styles.option, domain === item.id && styles.optionOn)}>
                <input
                  type="radio"
                  name="domain"
                  checked={domain === item.id}
                  onChange={() => update({ domain: item.id })}
                />
                <span>{item.label}</span>
                {item.id && Number.isFinite(facets[item.id]) && (
                  <span className={styles.count}>{formatNumber(facets[item.id])}</span>
                )}
              </label>
            ))}
          </fieldset>

          <fieldset className={styles.group}>
            <legend>Cấp độ CEFR</legend>
            <div className={styles.levels}>
              {CEFR_LEVELS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={level === value}
                  className={clsx(styles.levelButton, level === value && styles.levelOn)}
                  onClick={() => update({ level: level === value ? "" : value })}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className={styles.group}>
            <legend>Trạng thái của bạn</legend>
            {[
              { id: "", label: "Tất cả" },
              ...Object.entries(WORD_STATUS).map(([id, meta]) => ({ id, label: meta.label })),
            ].map((item) => (
              <label key={item.id || "all"} className={clsx(styles.option, status === item.id && styles.optionOn)}>
                <input
                  type="radio"
                  name="status"
                  checked={status === item.id}
                  onChange={() => update({ status: item.id })}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </fieldset>

          <Button variant="ghost" size="sm" onClick={clearAll} disabled={!chips.length}>
            Xóa bộ lọc
          </Button>
        </aside>

        <div className={styles.main}>
          <div className={styles.toolbar}>
            <Input
              label="Tìm từ vựng"
              labelHidden
              icon={Search}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo từ tiếng Anh hoặc nghĩa tiếng Việt…"
              autoComplete="off"
              spellCheck={false}
              className={styles.search}
            />
            <Select
              label="Sắp xếp"
              labelHidden
              value={sort}
              onChange={(event) => update({ sort: event.target.value === "newest" ? "" : event.target.value })}
              options={SORTS}
              className={styles.sort}
            />
          </div>

          <div className={styles.chips} aria-live="polite">
            <span className={styles.total}>{data ? `${formatNumber(data.total)} từ` : " "}</span>
            {chips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className={styles.chip}
                onClick={() => {
                  if (chip.key === "q") setSearch("");
                  update({ [chip.key]: "" });
                }}
                aria-label={`Bỏ lọc ${chip.label}`}
              >
                {chip.label}
                <Icon as={X} size={14} />
              </button>
            ))}
          </div>

          {error && <ErrorCallout error={error} onRetry={reload} />}

          <Card padding="none" aria-busy={loading || undefined}>
            {loading && !data ? (
              <div className={styles.skeletons} role="status" aria-label="Đang tải từ vựng">
                {[0, 1, 2, 3, 4].map((key) => (
                  <div key={key} className={styles.skeletonRow}>
                    <Skeleton width="30%" height={20} />
                    <Skeleton width="55%" height={14} />
                  </div>
                ))}
              </div>
            ) : data?.items?.length ? (
              <div className={clsx(loading && styles.stale)}>
                {data.items.map((item) => (
                  <WordEntry
                    key={item.id}
                    word={item.word}
                    ipa={item.phonetic}
                    pos={item.part_of_speech}
                    level={item.level}
                    domains={[item.domain]}
                    status={item.user_state?.status}
                    meaning={item.meaning}
                    mastery={item.user_state?.mastery || { meaning: 0, spelling: 0, context: 0 }}
                    to={`/vocabulary/${item.id}`}
                  />
                ))}
              </div>
            ) : (
              data && (
                <EmptyState
                  icon={SearchX}
                  tone="neutral"
                  title={q ? `Không tìm thấy “${q}”` : "Không có từ nào khớp bộ lọc"}
                  description={
                    chips.length > 1
                      ? "Thử bỏ bớt bộ lọc lĩnh vực, cấp độ hoặc trạng thái."
                      : "Kiểm tra lại chính tả hoặc thử tìm bằng nghĩa tiếng Việt."
                  }
                >
                  {chips.length > 0 && <Button onClick={clearAll}>Xóa bộ lọc</Button>}
                </EmptyState>
              )
            )}
            {data && (
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={data.total}
                onChange={(next) => {
                  update({ page: next > 1 ? String(next) : "" }, false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
