import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CircleCheck, CircleX, CloudCheck, HelpCircle, Timer } from "lucide-react";
import clsx from "clsx";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill, { CefrBadge } from "../../components/ui/Pill";
import Callout from "../../components/ui/Callout";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/Card";
import FocusHeader from "../../components/learning/FocusHeader";
import DomainPill from "../../components/learning/DomainPill";
import { OptionGroup } from "../../components/learning/OptionCard";
import { CEFR_LABEL, CEFR_LEVELS, SKILL_META } from "../../components/learning/meta";
import { useAuth } from "../../auth/AuthProvider";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useHotkeys } from "../../lib/keyboard";
import { normalizeApiError } from "../../lib/errors";
import { formatNumber } from "../../lib/format";
import { splitCloze } from "../learn/answerText";
import { createAssessment, submitAssessment } from "../../services/lessonService";
import styles from "./PlacementTestPage.module.css";

const SKIPPED = "__skip__";
const storageKey = (attemptId) => `sv_assessment_${attemptId}`;

function readSaved(attemptId) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(attemptId)) || "null");
  } catch {
    return null;
  }
}

const mmss = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * SCR-05/06 Kiểm tra trình độ (Beta, outside the MVP). Uses the existing level
 * assessment API (20 questions, pass ≥ 85% to unlock the target level). It never
 * changes Mastery or FSRS. Answers are autosaved on this device so a reload resumes.
 */
export default function PlacementTestPage() {
  const { domain, level } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const target = String(level || "").toUpperCase();
  const domains = (params.get("domains") || domain || "")
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);
  const returnTo = params.get("return") || "/learn";
  useDocumentTitle(`Kiểm tra trình độ ${target}`);

  const [attempt, setAttempt] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [timeLeft, setTimeLeft] = useState(null);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [startedAt] = useState(() => new Date());

  const load = useCallback(() => {
    setLoadError(null);
    createAssessment(
      domain,
      target,
      params.get("skip") === "1",
      params.get("placement") === "1" ? target : null,
      domains.length ? domains : null,
    )
      .then((data) => {
        setAttempt(data);
        const saved = readSaved(data.attempt_id);
        setAnswers(saved?.answers || {});
        setCurrent(Math.min(saved?.current || 0, Math.max(0, (data.questions?.length || 1) - 1)));
        if (data.expires_at) setTimeLeft(Math.max(0, Math.floor((new Date(data.expires_at) - Date.now()) / 1000)));
      })
      .catch((error) => setLoadError(normalizeApiError(error)));
  }, [domain, target]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(load, [load]);

  // Autosave answers on this device.
  useEffect(() => {
    if (!attempt || result) return;
    try {
      localStorage.setItem(storageKey(attempt.attempt_id), JSON.stringify({ answers, current }));
    } catch {
      // Storage full or disabled: answers stay in memory.
    }
  }, [answers, current, attempt, result]);

  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0 || result) return undefined;
    const timer = setInterval(() => setTimeLeft((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [timeLeft === null, result]); // eslint-disable-line react-hooks/exhaustive-deps

  const questions = useMemo(() => attempt?.questions || [], [attempt]);
  const total = questions.length;
  const question = questions[current];
  const answeredCount = questions.filter((q) => answers[q.exercise_item_id]).length;

  const submit = useCallback(
    async (force = false) => {
      if (!attempt || submitting || result) return;
      const missing = questions.filter((q) => !answers[q.exercise_item_id]).length;
      if (missing && !force) {
        setSubmitError(`Còn ${missing} câu chưa trả lời. Chọn “Tôi không biết” nếu bạn muốn bỏ qua.`);
        return;
      }
      setSubmitting(true);
      setSubmitError(null);
      try {
        const res = await submitAssessment(
          attempt.attempt_id,
          questions.map((q) => {
            const value = answers[q.exercise_item_id];
            return { exercise_item_id: q.exercise_item_id, answer: !value || value === SKIPPED ? "" : value };
          }),
        );
        setResult(res);
        localStorage.removeItem(storageKey(attempt.attempt_id));
        refreshUser({ force: true });
      } catch (error) {
        setSubmitError(normalizeApiError(error).message);
      } finally {
        setSubmitting(false);
      }
    },
    [answers, attempt, questions, refreshUser, result, submitting],
  );

  // Time is up: submit what we have.
  useEffect(() => {
    if (timeLeft === 0 && attempt && !result && !submitting) submit(true);
  }, [timeLeft, attempt, result, submitting, submit]);

  const setAnswer = (value) => {
    setAnswers((old) => ({ ...old, [question.exercise_item_id]: value }));
    setSubmitError(null);
  };
  const goNext = () => (current + 1 < total ? setCurrent(current + 1) : submit());

  useHotkeys(
    { Enter: () => answers[question?.exercise_item_id] && goNext() },
    { enabled: Boolean(question) && !result && !submitting },
  );

  if (loadError) {
    return (
      <div className={styles.center}>
        <ErrorCallout error={loadError} onRetry={load} title="Chưa mở được bài kiểm tra" />
        <Button onClick={() => navigate(returnTo)}>Quay lại</Button>
      </div>
    );
  }
  if (!attempt) {
    return (
      <div className={styles.center} role="status" aria-label="Đang chuẩn bị bài kiểm tra">
        <Skeleton height={10} radius="pill" />
        <Skeleton width="60%" height={40} />
        <Skeleton height={200} radius="md" />
      </div>
    );
  }

  if (result) {
    const passed = Boolean(result.passed);
    const opened = String(result.opened_level || result.next_level || (passed ? target : "")).toUpperCase();
    const reached = passed ? opened || target : null;
    const wrong = (result.results || []).map((r, i) => ({ ...r, index: i })).filter((r) => !r.correct);
    const need = Math.ceil((result.total || total) * 0.85);
    return (
      <div className={styles.page}>
        <div className={styles.resultWrap}>
          <div className={styles.resultHead}>
            <Pill tone="outline">Beta · Tính năng mở rộng · ngoài MVP</Pill>
            <h1 className={styles.resultTitle}>
              <Icon as={passed ? CircleCheck : CircleX} size={30} className={passed ? styles.ok : styles.bad} />
              {passed ? `Bạn đã đạt cấp ${reached}` : `Chưa đạt cấp ${target}`}
            </h1>
            <p className={styles.muted}>
              {passed
                ? "Lộ trình học đã được cập nhật theo cấp độ mới."
                : `Cần đúng tối thiểu ${need}/${result.total} câu (85%). Bạn có thể học thêm rồi thử lại sau.`}
            </p>
          </div>
          <div className={styles.stats}>
            <StatCard label="Câu đúng" value={`${formatNumber(result.correct)}/${formatNumber(result.total)}`} />
            <StatCard label="Tỉ lệ đúng" value={`${formatNumber(result.percent)}%`} hint="Yêu cầu 85%" />
            <StatCard label="Thời gian làm bài" value={mmss(Math.round((Date.now() - startedAt.getTime()) / 1000))} />
          </div>
          <section className={styles.scaleCard} aria-labelledby="scale-title">
            <h2 id="scale-title" className={styles.cardTitle}>
              Thang CEFR
            </h2>
            <div className={styles.domainsRow}>
              {domains.map((id) => (
                <DomainPill key={id} domain={id} full />
              ))}
            </div>
            <ol className={styles.scale}>
              {CEFR_LEVELS.map((value) => (
                <li
                  key={value}
                  className={clsx(value === (reached || target) && (passed ? styles.scaleOn : styles.scaleTarget))}
                >
                  <b>{value}</b>
                  <span>{CEFR_LABEL[value]}</span>
                  {value === (reached || target) && <small>{passed ? "Cấp mới" : "Mục tiêu"}</small>}
                </li>
              ))}
            </ol>
          </section>
          <Callout tone="info">
            Kết quả chỉ dùng để mở cấp độ trong lộ trình. Bài kiểm tra không thay đổi điểm Mastery hay lịch ôn FSRS của
            bạn.
          </Callout>
          {wrong.length > 0 && (
            <details className={styles.review}>
              <summary>Xem {formatNumber(wrong.length)} câu sai</summary>
              <ul>
                {wrong.map((item) => (
                  <li key={item.exercise_item_id}>
                    <span className={styles.muted}>Câu {item.index + 1}</span>
                    <p>{item.cloze || item.prompt}</p>
                    <span>
                      Bạn trả lời: <b>{item.user_answer || "(bỏ qua)"}</b> · Đáp án: <b>{item.correct_answer}</b>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className={styles.actions}>
            <Button to="/profile#goals">Chọn cấp độ khác</Button>
            <Button variant="primary" to={passed ? `/learn?domain=${domains[0] || domain}` : returnTo}>
              {passed ? "Bắt đầu học bài đầu tiên" : "Quay lại học"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const value = answers[question.exercise_item_id];
  const cloze = question.cloze ? splitCloze(question.cloze) : null;
  const segments = questions.map((q, i) => (i === current ? "current" : answers[q.exercise_item_id] ? "done" : "todo"));

  return (
    <div className={styles.page}>
      <FocusHeader
        title={`Kiểm tra trình độ · ${target}`}
        subtitle="Beta · ngoài MVP"
        segments={segments}
        counter={`${current + 1}/${total}`}
        onExit={() => setConfirmExit(true)}
        extra={
          <span className={styles.chips}>
            <span className={styles.saved} title="Câu trả lời được lưu tạm trên thiết bị này">
              <Icon as={CloudCheck} size={15} /> Đã lưu tạm
            </span>
            {timeLeft !== null && (
              <span className={clsx(styles.timer, timeLeft < 60 && styles.timerLow)} role="timer" aria-live="off">
                <Icon as={Timer} size={15} />
                <span className="sr-only">Thời gian còn lại </span>
                {mmss(timeLeft)}
              </span>
            )}
          </span>
        }
      />

      <div className={styles.stage}>
        <div className={styles.card}>
          <div className={styles.types}>
            <Pill tone={question.skill}>{SKILL_META[question.skill]?.label || question.skill}</Pill>
            <CefrBadge level={question.level || target} />
            <span className={styles.muted}>
              Đã trả lời {formatNumber(answeredCount)}/{formatNumber(total)}
            </span>
          </div>

          {cloze ? (
            <p className={styles.cloze} lang="en">
              {cloze.before}
              <span className={styles.blank}>{value && value !== SKIPPED ? value : " "}</span>
              {cloze.after}
            </p>
          ) : (
            <h1 className={styles.prompt}>{question.prompt}</h1>
          )}

          {question.options?.length ? (
            <OptionGroup
              label="Các lựa chọn"
              options={question.options.map((option) => ({ value: option, label: option }))}
              value={value && value !== SKIPPED ? value : null}
              onChange={setAnswer}
              onEnter={goNext}
            />
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (value) goNext();
              }}
            >
              <label htmlFor="placement-answer" className="sr-only">
                Câu trả lời
              </label>
              <input
                id="placement-answer"
                key={question.exercise_item_id}
                className={styles.input}
                value={value && value !== SKIPPED ? value : ""}
                onChange={(event) => setAnswer(event.target.value)}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                lang="en"
                placeholder="Gõ câu trả lời…"
                autoFocus
              />
            </form>
          )}

          {value === SKIPPED && <p className={styles.muted}>Bạn đã chọn “Tôi không biết” cho câu này.</p>}
          {submitError && (
            <Callout tone="bad" live>
              {submitError}
            </Callout>
          )}
        </div>
      </div>

      <div className={styles.actionbar}>
        <div className={styles.actionInner}>
          <Button
            variant="ghost"
            iconLeft={<Icon as={ArrowLeft} />}
            onClick={() => setCurrent(current - 1)}
            disabled={current === 0}
          >
            Câu trước
          </Button>
          <Button
            iconLeft={<Icon as={HelpCircle} size={16} />}
            onClick={() => {
              setAnswer(SKIPPED);
              if (current + 1 < total) setCurrent(current + 1);
            }}
          >
            Tôi không biết
          </Button>
          <Button
            variant="primary"
            size="lg"
            className={styles.next}
            iconRight={current + 1 < total ? <Icon as={ArrowRight} /> : null}
            onClick={goNext}
            disabled={!value}
            loading={submitting}
          >
            {current + 1 < total ? "Câu tiếp theo" : "Nộp bài"}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmExit}
        tone="primary"
        title="Tạm dừng bài kiểm tra?"
        description="Câu trả lời đã được lưu trên thiết bị này. Đồng hồ vẫn tiếp tục chạy; quay lại trước khi hết giờ để làm tiếp."
        confirmLabel="Tạm dừng và lưu"
        cancelLabel="Làm tiếp"
        onCancel={() => setConfirmExit(false)}
        onConfirm={() => navigate(returnTo)}
      />
    </div>
  );
}
