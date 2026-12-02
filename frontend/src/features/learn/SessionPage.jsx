import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Info, Lightbulb, SkipForward, WifiOff } from "lucide-react";
import clsx from "clsx";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill, { CefrBadge } from "../../components/ui/Pill";
import Callout from "../../components/ui/Callout";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/Toast";
import FocusHeader from "../../components/learning/FocusHeader";
import FeedbackBar from "../../components/learning/FeedbackBar";
import DomainPill from "../../components/learning/DomainPill";
import SpeakButton from "../../components/learning/SpeakButton";
import { OptionGroup } from "../../components/learning/OptionCard";
import { SKILL_META, domainMeta } from "../../components/learning/meta";
import { useAuth } from "../../auth/AuthProvider";
import { DUE_CHANGED_EVENT } from "../../hooks/useDueCount";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useHotkeys } from "../../lib/keyboard";
import { normalizeApiError } from "../../lib/errors";
import { uuid } from "../../lib/id";
import { formatNumber } from "../../lib/format";
import { fetchSessionExercises, finishSession, requestHint, submitSessionAnswer } from "../../services/learningService";
import { diffText, editDistance, normalize, promptWord, splitCloze } from "./answerText";
import styles from "./SessionPage.module.css";

const SAVE_FAILED = "Chưa lưu được câu trả lời. Không có thay đổi nào được ghi; câu trả lời vẫn còn trên màn hình.";

function sessionTitle(session, meta) {
  if (meta?.title) return meta.title;
  const domain = domainMeta(session.domain);
  if (session.kind === "review") return "Phiên ôn tập";
  return `Phiên học · ${domain?.short || ""} ${session.level || ""}`.trim();
}

function sessionSubtitle(session, meta) {
  if (meta?.subtitle) return meta.subtitle;
  if (session.kind === "review") return `${formatNumber(session.question_count)} câu theo kỹ năng yếu`;
  return session.unit
    ? `Bài ${session.unit} · ${domainMeta(session.domain)?.label || ""}`
    : domainMeta(session.domain)?.label;
}

function explanation(item, result, skipped, typed) {
  if (skipped) return "Bạn đã bỏ qua câu này nên được tính là chưa đúng. Chỉ điểm của kỹ năng này thay đổi.";
  const skill = SKILL_META[item.skill]?.label;
  const others = ["meaning", "spelling", "context"]
    .filter((s) => s !== item.skill)
    .map((s) => SKILL_META[s].label)
    .join(" và ");
  if (result.error_type === "spelling_error") {
    const distance = editDistance(typed, result.correct_answer);
    const near = distance > 0 && distance <= 2 ? `Bạn viết gần đúng (sai ${distance} chữ cái), nên ` : "";
    return `${near}đây là lỗi chính tả, không phải lỗi hiểu nghĩa. Điểm ${others} của từ này giữ nguyên.`;
  }
  if (result.error_type === "context_error") {
    return `Từ bạn điền chưa khớp với câu. Đây là lỗi ngữ cảnh; điểm ${others} của từ này giữ nguyên.`;
  }
  return `Bạn chọn một nghĩa khác. Chỉ điểm ${skill} thay đổi; điểm ${others} giữ nguyên.`;
}

/** SCR-11…15: one learning session, question by question. */
export default function SessionPage() {
  const { sessionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUser } = useAuth();
  const meta = useMemo(() => location.state?.meta || {}, [location.state]);

  const [session, setSession] = useState(
    location.state?.session?.session_id === sessionId ? location.state.session : null,
  );
  const [loadError, setLoadError] = useState(null);
  const [index, setIndex] = useState(() => Number(location.state?.session?.answered_count || 0));
  const [results, setResults] = useState([]); // per index: { item, result, answer, skipped }
  const [answer, setAnswer] = useState("");
  const [choice, setChoice] = useState(null);
  const [hint, setHint] = useState(null);
  const [hintBusy, setHintBusy] = useState(false);
  const [phase, setPhase] = useState("answering"); // answering | checking | feedback | finishing
  const [inlineError, setInlineError] = useState(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [startedAt] = useState(() => new Date());

  const attemptIds = useRef({});
  const shownAt = useRef(performance.now());
  const pending = useRef(null);
  const inputRef = useRef(null);

  useDocumentTitle("Phiên học");

  // Load (or reload after refresh): resume at the first unanswered item.
  useEffect(() => {
    if (session) return;
    let active = true;
    fetchSessionExercises(sessionId)
      .then((data) => {
        if (!active) return;
        setSession(data);
        setIndex(Math.min(Number(data.answered_count || 0), Math.max(0, (data.exercises?.length || 1) - 1)));
      })
      .catch((error) => active && setLoadError(normalizeApiError(error)));
    return () => {
      active = false;
    };
  }, [session, sessionId]);

  const exercises = useMemo(() => session?.exercises || [], [session]);
  const item = exercises[index];
  const total = exercises.length;
  const finishedOnLoad = session?.status === "finished";

  // New item on screen: new attempt_id + start the response timer.
  useEffect(() => {
    if (!item) return;
    if (!attemptIds.current[index]) attemptIds.current[index] = uuid();
    shownAt.current = performance.now();
    pending.current = null;
    setAnswer("");
    setChoice(null);
    setHint(null);
    setInlineError(null);
    setPhase("answering");
    if (item.skill !== "meaning") setTimeout(() => inputRef.current?.focus(), 0);
  }, [index, item]);

  const current = results[index];

  const send = useCallback(
    async (payload) => {
      setPhase("checking");
      setInlineError(null);
      try {
        const result = await submitSessionAnswer(sessionId, payload);
        pending.current = null;
        toast.dismiss("answer-retry");
        setResults((old) => {
          const next = [...old];
          next[index] = { item, result, answer: payload.answer, skipped: payload.skipped };
          return next;
        });
        setPhase("feedback");
      } catch (error) {
        const normalized = normalizeApiError(error);
        setPhase("answering");
        if (normalized.status === 0 || normalized.status >= 500) {
          toast.show({
            id: "answer-retry",
            tone: "bad",
            icon: WifiOff,
            message: SAVE_FAILED,
            duration: 0,
            action: { label: "Gửi lại", onClick: () => pending.current && send(pending.current) },
          });
        } else {
          setInlineError(normalized.message);
        }
      }
    },
    [index, item, sessionId, toast],
  );

  const submit = useCallback(
    ({ skipped = false } = {}) => {
      if (!item || phase !== "answering") return;
      const value = item.skill === "meaning" ? choice : answer.trim();
      if (!skipped && !value) return;
      const payload = {
        exerciseItemId: item.exercise_item_id,
        answer: skipped ? "" : value,
        attemptId: attemptIds.current[index],
        responseTimeMs: performance.now() - shownAt.current,
        hintUsed: Boolean(hint),
        skipped,
      };
      // Retries reuse this exact payload (same attempt_id) so nothing is counted twice.
      pending.current = payload;
      send(payload);
    },
    [answer, choice, hint, index, item, phase, send],
  );

  const takeHint = useCallback(async () => {
    if (!item || hint || hintBusy || phase !== "answering") return;
    setHintBusy(true);
    try {
      const data = await requestHint(sessionId, item.exercise_item_id);
      setHint(data);
      if (data.type === "remove_option" && choice === data.removed_option) setChoice(null);
    } catch (error) {
      toast.show({ tone: "bad", message: normalizeApiError(error).message });
    } finally {
      setHintBusy(false);
    }
  }, [choice, hint, hintBusy, item, phase, sessionId, toast]);

  const finish = useCallback(async () => {
    setPhase("finishing");
    let finishResult = null;
    try {
      finishResult = await finishSession(sessionId);
    } catch (error) {
      toast.show({
        tone: "warn",
        message: `Chưa chốt được phiên học: ${normalizeApiError(error).message} Kết quả từng câu vẫn đã được lưu.`,
      });
    }
    refreshUser({ force: true });
    window.dispatchEvent(new Event(DUE_CHANGED_EVENT));
    navigate(`/learn/session/${sessionId}/summary`, {
      replace: true,
      state: {
        session,
        meta,
        finish: finishResult,
        durationMs: Date.now() - startedAt.getTime(),
        results: results.map((entry) =>
          entry
            ? {
                exercise_item_id: entry.item.exercise_item_id,
                vocabulary_id: entry.item.vocabulary_id,
                skill: entry.item.skill,
              }
            : null,
        ),
      },
    });
  }, [meta, navigate, refreshUser, results, session, sessionId, startedAt, toast]);

  const next = useCallback(() => {
    if (phase !== "feedback") return;
    if (index + 1 < total) setIndex(index + 1);
    else finish();
  }, [finish, index, phase, total]);

  useHotkeys(
    { h: takeHint, s: () => submit({ skipped: true }), Enter: () => submit() },
    { enabled: phase === "answering" && Boolean(item) },
  );

  if (loadError) {
    return (
      <div className={styles.center}>
        <ErrorCallout
          error={loadError}
          onRetry={() => {
            setLoadError(null);
            setSession(null);
          }}
          title="Không mở được phiên học"
        />
        <Button to="/learn">Về lộ trình học</Button>
      </div>
    );
  }
  if (!session) {
    return (
      <div className={styles.center} role="status" aria-label="Đang tải phiên học">
        <Skeleton height={10} radius="pill" />
        <Skeleton width="45%" height={54} />
        <Skeleton height={140} radius="md" />
      </div>
    );
  }
  if (!total || finishedOnLoad) {
    return (
      <div className={styles.center}>
        <EmptyState
          title={finishedOnLoad ? "Phiên học này đã kết thúc" : "Phiên học không có câu hỏi"}
          description={finishedOnLoad ? "Xem kết quả hoặc bắt đầu một phiên mới." : "Chọn bài học khác trong lộ trình."}
        >
          {finishedOnLoad && <Button to={`/learn/session/${sessionId}/summary`}>Xem kết quả</Button>}
          <Button variant="primary" to="/learn">
            Về lộ trình học
          </Button>
        </EmptyState>
      </div>
    );
  }

  const segments = exercises.map((_, i) => {
    if (results[i]) return (results[i].result.is_correct ?? results[i].result.correct) ? "done" : "miss";
    if (i === index) return "current";
    return "todo";
  });
  const skill = SKILL_META[item.skill];
  const result = current?.result;
  const isCorrect = result ? Boolean(result.is_correct ?? result.correct) : null;
  const locked = phase !== "answering";
  const canCheck = item.skill === "meaning" ? Boolean(choice) : Boolean(answer.trim());

  const optionStates = {};
  if (hint?.type === "remove_option") optionStates[hint.removed_option] = "removed";
  if (result && item.skill === "meaning") {
    (item.options || []).forEach((option) => {
      if (normalize(option) === normalize(result.correct_answer)) optionStates[option] = "correct";
      else if (option === current.answer) optionStates[option] = "wrong";
      else if (optionStates[option] !== "removed") optionStates[option] = "dimmed";
    });
  }

  const typedWrong = result && !isCorrect && item.skill !== "meaning";
  const diff = typedWrong ? diffText(current.answer, result.correct_answer) : null;
  const cloze = item.skill === "context" ? splitCloze(item.cloze) : null;

  return (
    <div className={styles.page}>
      <FocusHeader
        title={sessionTitle(session, meta)}
        subtitle={sessionSubtitle(session, meta)}
        segments={segments}
        counter={`${index + 1}/${total}`}
        startedAt={session.started_at || startedAt}
        timerRunning={phase !== "finishing"}
        onExit={() => setConfirmExit(true)}
      />

      <div className={clsx(styles.stage, result && styles.stageFeedback)}>
        <div className={styles.card}>
          <div className={styles.types}>
            <Pill tone={skill.tone}>
              <span className={clsx(styles.dot, styles[item.skill])} aria-hidden="true" />
              {skill.label} · {skill.format}
            </Pill>
            <CefrBadge level={item.level} />
            <DomainPill domain={item.domain} />
          </div>

          {item.skill === "meaning" && (
            <>
              <div>
                <div className={styles.promptRow}>
                  <h1 className={styles.promptWord} lang="en">
                    {promptWord(item)}
                  </h1>
                  <SpeakButton text={promptWord(item)} />
                </div>
                <p className={styles.promptSub}>
                  {item.phonetic && <span className={styles.ipa}>{item.phonetic}</span>}
                  {item.part_of_speech && <span className={styles.pos}>{item.part_of_speech}</span>}
                  <span>Chọn nghĩa đúng của từ này.</span>
                </p>
              </div>
              <OptionGroup
                label="Các lựa chọn nghĩa"
                options={(item.options || []).map((option) => ({ value: option, label: option }))}
                value={choice}
                onChange={setChoice}
                onEnter={() => submit()}
                states={optionStates}
                disabled={locked}
              />
            </>
          )}

          {item.skill === "spelling" && (
            <>
              <div>
                <h1 className={styles.promptMeaning}>{item.meaning || item.prompt}</h1>
                <p className={styles.promptSub}>
                  {item.part_of_speech && <span className={styles.pos}>{item.part_of_speech}</span>}
                  <span>Gõ từ tiếng Anh có nghĩa này.</span>
                </p>
              </div>
              {!typedWrong && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    submit();
                  }}
                >
                  <label htmlFor="answer" className="sr-only">
                    Từ tiếng Anh
                  </label>
                  <input
                    id="answer"
                    ref={inputRef}
                    className={clsx(styles.bigInput, result && isCorrect && styles.bigInputOk)}
                    value={result ? current.answer : answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    disabled={locked}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    lang="en"
                    placeholder="Gõ từ…"
                  />
                </form>
              )}
            </>
          )}

          {item.skill === "context" && (
            <>
              <div>
                <p className={styles.cloze} lang="en">
                  {cloze.before}
                  <span className={styles.blank}>{result ? result.correct_answer : answer.trim() || " "}</span>
                  {cloze.after}
                </p>
                <p className={styles.promptSub}>
                  {item.meaning && (
                    <span>
                      Nghĩa: <b>{item.meaning}</b>
                    </span>
                  )}
                  {item.part_of_speech && <span className={styles.pos}>{item.part_of_speech}</span>}
                </p>
              </div>
              {!typedWrong && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    submit();
                  }}
                >
                  <label htmlFor="answer" className="sr-only">
                    Từ còn thiếu
                  </label>
                  <input
                    id="answer"
                    ref={inputRef}
                    className={clsx(styles.bigInput, result && isCorrect && styles.bigInputOk)}
                    value={result ? current.answer : answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    disabled={locked}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    lang="en"
                    placeholder="Điền từ còn thiếu…"
                  />
                </form>
              )}
            </>
          )}

          {hint?.type === "reveal" && !result && (
            <Pill tone="warn" icon={<Icon as={Lightbulb} size={14} />} className={styles.hintChip}>
              Gợi ý: chữ đầu “{hint.first_letter}”, {formatNumber(hint.length)} chữ cái · điểm cộng giảm một nửa
            </Pill>
          )}
          {hint?.type === "remove_option" && !result && (
            <p className={styles.hintNote}>
              <Icon as={Lightbulb} size={14} /> Đã loại một đáp án sai · điểm cộng giảm một nửa
            </p>
          )}

          {typedWrong && (
            <div className={styles.diff}>
              <div className={styles.diffCard}>
                <span className={styles.diffLabel}>Bạn đã gõ</span>
                <span className={styles.diffWord} lang="en">
                  {current.skipped ? (
                    <em className={styles.skipped}>(bỏ qua)</em>
                  ) : (
                    diff.typed.map((part, i) => (
                      <span key={i} className={part.changed ? styles.bad : undefined}>
                        {part.text}
                      </span>
                    ))
                  )}
                </span>
              </div>
              <div className={clsx(styles.diffCard, styles.diffOk)}>
                <span className={styles.diffLabel}>Đáp án đúng</span>
                <span className={styles.diffWord} lang="en">
                  {diff.correct.map((part, i) => (
                    <span key={i} className={part.changed ? styles.good : undefined}>
                      {part.text}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          )}

          {result && !isCorrect && (
            <Callout tone="warn" icon={Info}>
              {explanation(item, result, current.skipped, current.answer)}
            </Callout>
          )}

          {inlineError && (
            <Callout tone="bad" live>
              {inlineError}
            </Callout>
          )}
        </div>
      </div>

      {!result && (
        <div className={styles.actionbar}>
          <div className={styles.actionInner}>
            <Button
              iconLeft={<Icon as={Lightbulb} size={16} />}
              onClick={takeHint}
              disabled={Boolean(hint) || locked}
              loading={hintBusy}
              aria-keyshortcuts="H"
              title="Phím H"
            >
              {hint ? "Đã dùng gợi ý" : "Gợi ý"}
            </Button>
            <Button
              variant="ghost"
              iconLeft={<Icon as={SkipForward} size={16} />}
              onClick={() => submit({ skipped: true })}
              disabled={locked}
              aria-keyshortcuts="S"
              title="Phím S"
            >
              Bỏ qua
            </Button>
            <span className={styles.keys} aria-hidden="true">
              {item.skill === "meaning" ? "1–4 chọn · " : ""}Enter kiểm tra · H gợi ý · S bỏ qua
            </span>
            <Button
              variant="primary"
              size="lg"
              className={styles.check}
              onClick={() => submit()}
              disabled={!canCheck || locked}
              loading={phase === "checking"}
              aria-keyshortcuts="Enter"
            >
              Kiểm tra
            </Button>
          </div>
        </div>
      )}

      {result && (
        <FeedbackBar
          onContinue={next}
          continueLabel={index + 1 < total ? "Tiếp tục" : "Xem kết quả"}
          result={{
            correct: isCorrect,
            skill: item.skill,
            xpGained: result.xp_gained,
            scoreBefore: result.score_before,
            scoreAfter: result.score_after ?? result.mastery?.[item.skill],
            errorType: result.error_type,
            correctAnswer: isCorrect ? null : result.correct_answer,
            responseTimeMs: result.response_time_ms,
            hintUsed: result.hint_used,
            nextReviewAt: result.next_review_at,
            nextReviewScheduled: result.next_review_scheduled,
          }}
        />
      )}

      <ConfirmDialog
        open={confirmExit}
        tone="primary"
        title="Thoát phiên học?"
        description="Các câu đã trả lời đã được lưu vào tiến độ. Bạn có thể bắt đầu phiên mới bất cứ lúc nào."
        confirmLabel="Thoát"
        cancelLabel="Học tiếp"
        onCancel={() => setConfirmExit(false)}
        onConfirm={() => navigate(meta.returnTo || (session.kind === "review" ? "/review" : "/learn"))}
      />
    </div>
  );
}
