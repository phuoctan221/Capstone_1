import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CalendarCheck, RotateCcw, WifiOff } from "lucide-react";
import clsx from "clsx";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import { CefrBadge } from "../../components/ui/Pill";
import EmptyState from "../../components/ui/EmptyState";
import ErrorCallout from "../../components/ui/ErrorCallout";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Skeleton from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/Card";
import { useToast } from "../../components/ui/Toast";
import FocusHeader from "../../components/learning/FocusHeader";
import RatingButtons from "../../components/learning/RatingButtons";
import DomainPill from "../../components/learning/DomainPill";
import SpeakButton from "../../components/learning/SpeakButton";
import HighlightedText from "../../components/learning/HighlightedText";
import { RATINGS, domainMeta } from "../../components/learning/meta";
import { useAuth } from "../../auth/AuthProvider";
import { useAsync } from "../../hooks/useAsync";
import { DUE_CHANGED_EVENT } from "../../hooks/useDueCount";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useHotkeys } from "../../lib/keyboard";
import { normalizeApiError } from "../../lib/errors";
import { uuid } from "../../lib/id";
import { formatFuture, formatInterval, formatNumber } from "../../lib/format";
import { fetchDueCards, reviewCard } from "../../services/learningService";
import styles from "./FlashcardsPage.module.css";

const LIMIT = 20;

/** SCR-18 Thẻ ghi nhớ (FSRS self-rating). */
export default function FlashcardsPage() {
  const [params] = useSearchParams();
  const domain = params.get("domain");
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUser } = useAuth();
  useDocumentTitle("Thẻ ghi nhớ");

  const { data, error, loading, reload } = useAsync(async () => {
    const due = await fetchDueCards();
    const cards = (Array.isArray(due) ? due : due?.items || [])
      .filter((card) => card.word && (!domain || domainMeta(card.domain)?.id === domain))
      .sort((a, b) => (Number(a.retrievability) || 0) - (Number(b.retrievability) || 0))
      .slice(0, LIMIT);
    return cards;
  }, [domain]);

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rated, setRated] = useState([]); // { card, rating, dueAt }
  const [confirmExit, setConfirmExit] = useState(false);
  const [startedAt] = useState(() => new Date());
  const reviewIds = useRef({});

  const cards = useMemo(() => data || [], [data]);
  const card = cards[index];
  const done = cards.length > 0 && index >= cards.length;

  useEffect(() => {
    if (card && !reviewIds.current[index]) reviewIds.current[index] = uuid();
    setFlipped(false);
  }, [card, index]);

  useEffect(() => {
    if (done) {
      refreshUser({ force: true });
      window.dispatchEvent(new Event(DUE_CHANGED_EVENT));
    }
  }, [done, refreshUser]);

  const rate = useCallback(
    async (rating) => {
      if (!card || busy) return;
      setBusy(true);
      const reviewId = reviewIds.current[index]; // reused on retry -> counted once
      try {
        const state = await reviewCard(card.vocabulary_id, rating, reviewId);
        toast.dismiss("review-retry");
        setRated((old) => [...old, { card, rating, dueAt: state?.fsrs?.due_at }]);
        setIndex((value) => value + 1);
      } catch (err) {
        const normalized = normalizeApiError(err);
        if (normalized.status === 0 || normalized.status >= 500) {
          toast.show({
            id: "review-retry",
            tone: "bad",
            icon: WifiOff,
            duration: 0,
            message: "Chưa lưu được đánh giá. Lịch ôn chưa thay đổi; thẻ vẫn còn trên màn hình.",
            action: { label: "Gửi lại", onClick: () => rate(rating) },
          });
        } else {
          toast.show({ tone: "bad", message: normalized.message });
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, card, index, toast],
  );

  useHotkeys({ " ": () => setFlipped((value) => !value) }, { enabled: Boolean(card) && !busy });

  const exit = () => (index > 0 && !done ? setConfirmExit(true) : navigate("/review"));

  const header = (
    <FocusHeader
      title="Ôn bằng thẻ ghi nhớ"
      subtitle={domain ? domainMeta(domain)?.label : "Từ đến hạn · khả năng nhớ thấp nhất trước"}
      segments={cards.length ? cards.map((_, i) => (i < index ? "done" : i === index ? "current" : "todo")) : undefined}
      counter={cards.length && !done ? `${index + 1}/${cards.length}` : undefined}
      startedAt={cards.length ? startedAt : undefined}
      timerRunning={!done}
      onExit={exit}
    />
  );

  let body;
  if (loading) {
    body = (
      <div className={styles.center} role="status" aria-label="Đang tải thẻ">
        <Skeleton height={340} radius="lg" />
        <Skeleton height={72} radius="md" />
      </div>
    );
  } else if (error) {
    body = (
      <div className={styles.center}>
        <ErrorCallout error={error} onRetry={reload} />
      </div>
    );
  } else if (!cards.length) {
    body = (
      <div className={styles.center}>
        <EmptyState
          icon={CalendarCheck}
          title="Không còn thẻ nào đến hạn"
          description="Hãy học thêm từ mới hoặc quay lại sau."
        >
          <Button to="/review">Về hàng đợi ôn tập</Button>
          <Button variant="primary" to="/learn">
            Học từ mới
          </Button>
        </EmptyState>
      </div>
    );
  } else if (done) {
    const counts = RATINGS.map((r) => ({ ...r, count: rated.filter((entry) => entry.rating === r.value).length }));
    body = (
      <div className={styles.center}>
        <h1 className={styles.doneTitle}>Đã ôn xong {formatNumber(rated.length)} thẻ</h1>
        <div className={styles.doneStats}>
          {counts.map((entry) => (
            <StatCard key={entry.value} label={entry.label} value={formatNumber(entry.count)} />
          ))}
        </div>
        <p className={styles.muted}>Lịch ôn mới đã được lưu. Các từ bạn chọn “Lại” sẽ quay lại sớm.</p>
        <div className={styles.doneActions}>
          <Button to="/dashboard">Về Tổng quan</Button>
          <Button variant="primary" iconLeft={<Icon as={RotateCcw} />} onClick={() => navigate("/review")}>
            Về hàng đợi ôn tập
          </Button>
        </div>
      </div>
    );
  } else {
    const intervals = card.intervals
      ? Object.fromEntries(Object.entries(card.intervals).map(([key, days]) => [key, formatInterval(days)]))
      : undefined;
    const recall = Number(card.retrievability);
    body = (
      <div className={styles.center}>
        <button
          type="button"
          className={clsx(styles.flash, flipped && styles.flipped)}
          onClick={() => setFlipped((value) => !value)}
          aria-label={
            flipped ? `Mặt sau: ${card.meaning}. Nhấn để xem mặt trước` : `Mặt trước: ${card.word}. Nhấn để lật thẻ`
          }
          aria-keyshortcuts="Space"
        >
          <span className={styles.flashMeta}>
            <CefrBadge level={card.level} />
            <DomainPill domain={card.domain} />
          </span>
          {!flipped ? (
            <>
              <span className={styles.headword} lang="en">
                {card.word}
              </span>
              {card.phonetic && <span className={styles.ipa}>{card.phonetic}</span>}
              <span className={styles.tap}>Nhấn thẻ hoặc phím Space để lật</span>
            </>
          ) : (
            <>
              <span className={styles.meaning}>{card.meaning}</span>
              {card.example && (
                <span className={styles.example} lang="en">
                  “<HighlightedText text={card.example} terms={card.word} />”
                </span>
              )}
              {Number.isFinite(recall) && recall > 0 && (
                <span className={styles.recall}>
                  Khả năng nhớ trước khi ôn: {formatNumber(Math.round(recall * 100))}%
                </span>
              )}
            </>
          )}
        </button>
        <div className={styles.speak}>
          <SpeakButton text={card.word} />
        </div>
        {flipped ? (
          <RatingButtons onRate={rate} intervals={intervals} disabled={busy} />
        ) : (
          <Button
            variant="primary"
            size="lg"
            onClick={() => setFlipped(true)}
            className={styles.flipButton}
            aria-keyshortcuts="Space"
          >
            Lật thẻ
          </Button>
        )}
        <p className={styles.foot}>
          {flipped ? "Phím 1–4 để đánh giá · " : ""}FSRS v6 · mức nhớ mục tiêu 90%
          {rated.length > 0 && rated[rated.length - 1].dueAt
            ? ` · “${rated[rated.length - 1].card.word}” gặp lại ${formatFuture(rated[rated.length - 1].dueAt)}`
            : ""}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {header}
      <div className={styles.stage}>{body}</div>
      <ConfirmDialog
        open={confirmExit}
        tone="primary"
        title="Dừng ôn tập?"
        description="Các thẻ đã đánh giá đã được lưu vào lịch ôn."
        confirmLabel="Dừng"
        cancelLabel="Ôn tiếp"
        onCancel={() => setConfirmExit(false)}
        onConfirm={() => navigate("/review")}
      />
    </div>
  );
}
