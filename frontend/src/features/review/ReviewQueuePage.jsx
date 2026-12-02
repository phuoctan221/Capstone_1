import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarCheck, Map, Play } from "lucide-react";
import clsx from "clsx";
import PageHeader from "../../components/ui/PageHeader";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill from "../../components/ui/Pill";
import Tabs from "../../components/ui/Tabs";
import DataTable from "../../components/ui/DataTable";
import EmptyState from "../../components/ui/EmptyState";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import { Meter } from "../../components/ui/Progress";
import DomainPill from "../../components/learning/DomainPill";
import { DOMAIN_META, DOMAIN_ORDER, SKILL_META, domainMeta } from "../../components/learning/meta";
import { useAsync } from "../../hooks/useAsync";
import { useStartSession } from "../learn/useStartSession";
import { fetchDueCards, fetchForecast } from "../../services/learningService";
import { formatDate, formatDateTime, formatNumber, formatRelative } from "../../lib/format";
import styles from "./ReviewQueuePage.module.css";

const MAX_SESSION = 20;

async function loadQueue() {
  const [due, forecast] = await Promise.all([fetchDueCards(), fetchForecast(7).catch(() => null)]);
  const cards = (Array.isArray(due) ? due : due?.items || []).filter((card) => card.word);
  // Lowest retrievability first (most likely to be forgotten).
  cards.sort((a, b) => (Number(a.retrievability) || 0) - (Number(b.retrievability) || 0));
  return { cards, forecast };
}

function dueText(value) {
  if (!value) return "—";
  const date = new Date(value);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Hôm nay";
  return formatRelative(date);
}

function recallTone(ratio) {
  if (ratio < 0.7) return "again";
  if (ratio < 0.85) return "hard";
  return "good";
}

/** SCR-17 Hàng đợi ôn tập. */
export default function ReviewQueuePage() {
  const navigate = useNavigate();
  const { data, error, loading, reload } = useAsync(loadQueue, []);
  const { start, starting } = useStartSession();
  const [mode, setMode] = useState("exercise");
  const [tab, setTab] = useState("all");

  const view = useMemo(() => {
    if (!data) return null;
    const counts = { all: data.cards.length };
    data.cards.forEach((card) => {
      const id = domainMeta(card.domain)?.id;
      if (id) counts[id] = (counts[id] || 0) + 1;
    });
    const rows = tab === "all" ? data.cards : data.cards.filter((card) => domainMeta(card.domain)?.id === tab);
    const buckets = { low: 0, mid: 0, high: 0 };
    data.cards.forEach((card) => {
      const r = Number(card.retrievability) || 0;
      if (r < 0.7) buckets.low += 1;
      else if (r < 0.85) buckets.mid += 1;
      else buckets.high += 1;
    });
    return { counts, rows, buckets };
  }, [data, tab]);

  if (loading) {
    return (
      <div className={styles.page} role="status" aria-label="Đang tải hàng đợi ôn tập">
        <Skeleton width={220} height={34} />
        <div className={styles.top}>
          <Skeleton height={130} radius="md" />
          <Skeleton height={130} radius="md" />
          <Skeleton height={130} radius="md" />
        </div>
        <Skeleton height={360} radius="md" />
      </div>
    );
  }
  if (error) {
    return (
      <div className={styles.page}>
        <PageHeader title="Ôn tập" />
        <ErrorCallout error={error} onRetry={reload} />
      </div>
    );
  }

  const total = data.cards.length;
  const nextDue = data.forecast?.next_due_at;
  const nextCount = data.forecast?.next_due_day_count;

  if (!total) {
    return (
      <div className={styles.page}>
        <PageHeader title="Ôn tập" lead="Từ có khả năng nhớ thấp nhất được xếp lên đầu." />
        <Card>
          <EmptyState
            icon={CalendarCheck}
            title="Không còn từ nào đến hạn"
            description={
              nextDue
                ? `Lần ôn tiếp theo: ${formatDateTime(nextDue)}${nextCount ? `, ${formatNumber(nextCount)} từ` : ""}. Trong lúc chờ, bạn có thể học thêm từ mới.`
                : "Bạn chưa có từ nào trong lịch ôn. Học từ mới để bắt đầu lịch ôn FSRS."
            }
          >
            <Button variant="primary" to="/learn" iconLeft={<Icon as={Map} />}>
              Học 10 từ mới
            </Button>
          </EmptyState>
        </Card>
      </div>
    );
  }

  const pool = view.rows.length ? view.rows : data.cards;
  const batch = pool.slice(0, MAX_SESSION);
  const startReview = () => {
    if (mode === "exercise") {
      start(
        { vocabularyIds: batch.map((card) => card.vocabulary_id) },
        { title: "Phiên ôn tập", subtitle: `${batch.length} từ đến hạn · kỹ năng yếu nhất`, returnTo: "/review" },
      );
    } else {
      navigate(`/review/flashcards${tab !== "all" ? `?domain=${tab}` : ""}`);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        title="Ôn tập"
        lead={`${formatNumber(total)} từ đến hạn. Từ có khả năng nhớ thấp nhất được xếp lên đầu.`}
        actions={
          <Button variant="primary" size="lg" iconLeft={<Icon as={Play} />} onClick={startReview} loading={starting}>
            Bắt đầu ôn {formatNumber(batch.length)} từ
          </Button>
        }
      />

      <div className={styles.top}>
        <fieldset className={styles.modes}>
          <legend className="sr-only">Cách ôn</legend>
          {[
            {
              id: "exercise",
              title: "Ôn bằng bài tập",
              text: "Mỗi từ dùng dạng bài của kỹ năng yếu nhất. Kết quả cập nhật điểm kỹ năng đó.",
            },
            {
              id: "flashcards",
              title: "Ôn bằng thẻ ghi nhớ",
              text: "Lật thẻ và tự đánh giá Lại / Khó / Tốt / Dễ. Kết quả cập nhật lịch ôn FSRS.",
            },
          ].map((option) => (
            <label key={option.id} className={clsx(styles.modeCard, mode === option.id && styles.modeOn)}>
              <input
                type="radio"
                name="review-mode"
                value={option.id}
                checked={mode === option.id}
                onChange={() => setMode(option.id)}
              />
              <span>
                <strong>{option.title}</strong>
                <span className={styles.muted}>{option.text}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <Card className={styles.dist} aria-labelledby="dist-title">
          <div className={styles.distHead}>
            <h2 id="dist-title" className={styles.cardTitle}>
              Phân bố đến hạn
            </h2>
            <span className={styles.muted}>{formatNumber(total)} từ</span>
          </div>
          <div className={styles.distBar} aria-hidden="true">
            {[
              ["low", "var(--again)"],
              ["mid", "var(--hard)"],
              ["high", "var(--good)"],
            ].map(([key, color]) =>
              view.buckets[key] ? <span key={key} style={{ flex: view.buckets[key], background: color }} /> : null,
            )}
          </div>
          <ul className={styles.distLegend}>
            <li>
              <span className={styles.sw} style={{ background: "var(--again)" }} />
              Nhớ dưới 70%: <b>{formatNumber(view.buckets.low)}</b>
            </li>
            <li>
              <span className={styles.sw} style={{ background: "var(--hard)" }} />
              70–85%: <b>{formatNumber(view.buckets.mid)}</b>
            </li>
            <li>
              <span className={styles.sw} style={{ background: "var(--good)" }} />
              Trên 85%: <b>{formatNumber(view.buckets.high)}</b>
            </li>
          </ul>
        </Card>
      </div>

      <DataTable
        caption="Danh sách từ đến hạn"
        rowKey={(card) => card.vocabulary_id}
        rows={view.rows}
        toolbar={
          <div className={styles.toolbar}>
            <Tabs
              label="Lọc theo lĩnh vực"
              value={tab}
              onChange={setTab}
              tabs={[
                { id: "all", label: "Tất cả", count: view.counts.all },
                ...DOMAIN_ORDER.filter((id) => view.counts[id]).map((id) => ({
                  id,
                  label: DOMAIN_META[id].short,
                  count: view.counts[id],
                })),
              ]}
            />
            <span className={styles.muted}>Sắp xếp: khả năng nhớ tăng dần</span>
          </div>
        }
        columns={[
          {
            key: "word",
            header: "Từ",
            render: (card) => (
              <span className={styles.wordCell}>
                <Link to={`/vocabulary/${card.vocabulary_id}`} className={styles.hw}>
                  {card.word}
                </Link>{" "}
                <span className={styles.muted}>{card.meaning}</span>
              </span>
            ),
          },
          { key: "domain", header: "Lĩnh vực", render: (card) => <DomainPill domain={card.domain} /> },
          {
            key: "weakest",
            header: "Kỹ năng yếu nhất",
            render: (card) =>
              card.weakest_skill ? (
                <Pill tone={card.weakest_skill}>
                  {SKILL_META[card.weakest_skill].label} ·{" "}
                  {formatNumber(Math.round(card.mastery?.[card.weakest_skill] ?? 0))}
                </Pill>
              ) : (
                "—"
              ),
          },
          {
            key: "retrievability",
            header: "Khả năng nhớ",
            sortable: true,
            sortValue: (card) => Number(card.retrievability) || 0,
            render: (card) => {
              const ratio = Number(card.retrievability) || 0;
              return (
                <span className={styles.recall}>
                  <Meter
                    value={ratio * 100}
                    tone={recallTone(ratio)}
                    size="sm"
                    label={`Khả năng nhớ ${card.word}`}
                    className={styles.recallMeter}
                  />
                  <b className="num">{formatNumber(Math.round(ratio * 100))}%</b>
                </span>
              );
            },
          },
          { key: "due", header: "Đến hạn từ", render: (card) => dueText(card.fsrs?.due_at) },
          {
            key: "last",
            header: "Lần ôn gần nhất",
            render: (card) =>
              card.fsrs?.last_reviewed_at ? (
                formatDate(card.fsrs.last_reviewed_at)
              ) : (
                <span className={styles.muted}>Chưa ôn</span>
              ),
          },
        ]}
      />
      {nextDue && (
        <p className={styles.muted}>
          Lần đến hạn kế tiếp: {formatDateTime(nextDue)}
          {nextCount ? ` (${formatNumber(nextCount)} từ)` : ""}.
        </p>
      )}
    </div>
  );
}
