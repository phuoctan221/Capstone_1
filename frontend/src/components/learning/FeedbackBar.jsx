import { useEffect, useRef } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import clsx from "clsx";
import Icon from "../ui/Icon";
import Button from "../ui/Button";
import { ERROR_TYPE_LABEL, SKILL_META } from "./meta";
import { formatDate, formatFuture, formatNumber, formatSeconds } from "../../lib/format";
import { useHotkeys } from "../../lib/keyboard";
import styles from "./FeedbackBar.module.css";

const isNum = (value) => value !== null && value !== undefined && Number.isFinite(Number(value));

/**
 * Bottom bar after each answer (NFR07): verdict + XP, skill measured, score
 * before → after, error type, time & hint, next review. Fields without data are
 * hidden — never "undefined"/"null". Enter continues.
 *
 * @param {object} props
 * @param {object} props.result
 * @param {boolean} props.result.correct
 * @param {string} props.result.skill
 * @param {number} [props.result.xpGained]
 * @param {number} [props.result.scoreBefore]
 * @param {number} [props.result.scoreAfter]
 * @param {string} [props.result.errorType]
 * @param {string} [props.result.correctAnswer] Shown when wrong.
 * @param {number} [props.result.responseTimeMs]
 * @param {boolean} [props.result.hintUsed]
 * @param {string} [props.result.nextReviewAt] ISO date.
 * @param {boolean} [props.result.nextReviewScheduled] false = current schedule (not changed by this answer).
 * @param {() => void} props.onContinue
 * @param {string} [props.continueLabel='Tiếp tục']
 */
export default function FeedbackBar({ result, onContinue, continueLabel = "Tiếp tục" }) {
  const buttonRef = useRef(null);
  useHotkeys({ Enter: onContinue }, { allowInInputs: ["Enter"] });

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
  }, []);

  const ok = Boolean(result.correct);
  const skill = SKILL_META[result.skill];
  const xp = isNum(result.xpGained) ? ` · +${formatNumber(result.xpGained)} XP` : "";
  const errorLabel = !ok ? ERROR_TYPE_LABEL[result.errorType] : null;
  const title = ok ? `Chính xác${xp}` : `Chưa đúng${xp}`;

  const facts = [];
  if (skill) facts.push(["Kỹ năng được đo", skill.label]);
  if (errorLabel) facts.push(["Loại lỗi", errorLabel]);
  if (skill && isNum(result.scoreBefore) && isNum(result.scoreAfter)) {
    facts.push([`Điểm ${skill.label}`, `${Math.round(result.scoreBefore)} → ${Math.round(result.scoreAfter)}`]);
  } else if (skill && isNum(result.scoreAfter)) {
    facts.push([`Điểm ${skill.label}`, String(Math.round(result.scoreAfter))]);
  }
  if (isNum(result.responseTimeMs)) {
    facts.push([
      "Thời gian",
      `${formatSeconds(result.responseTimeMs)} · ${result.hintUsed ? "có dùng gợi ý" : "không dùng gợi ý"}`,
    ]);
  }

  let review = null;
  if (result.nextReviewAt) {
    const when = formatFuture(result.nextReviewAt);
    review =
      result.nextReviewScheduled === false
        ? [
            "Ôn lại theo lịch hiện tại",
            when === "đã đến hạn"
              ? `đã đến hạn (${formatDate(result.nextReviewAt)})`
              : `${when} (${formatDate(result.nextReviewAt)})`,
          ]
        : ["Ôn lại", when];
  }

  return (
    <div className={clsx(styles.bar, ok ? styles.ok : styles.bad)} role="status" aria-live="polite">
      <div className={styles.inner}>
        <span className={styles.icon} aria-hidden="true">
          <Icon as={ok ? Check : X} size={26} />
        </span>
        <div className={styles.body}>
          <p className={styles.title}>{title}</p>
          {!ok && result.correctAnswer && (
            <p className={styles.answer}>
              Đáp án: <b>{result.correctAnswer}</b>
            </p>
          )}
          {facts.length > 0 && (
            <dl className={styles.facts}>
              {facts.map(([key, value]) => (
                <div key={key}>
                  <dt>{key}:</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {review && (
            <p className={styles.review}>
              {review[0]}: <b>{review[1]}</b>
            </p>
          )}
        </div>
        <Button
          ref={buttonRef}
          variant={ok ? "primary" : "danger"}
          size="lg"
          iconRight={<Icon as={ArrowRight} />}
          onClick={onContinue}
          className={styles.continue}
        >
          {continueLabel}
        </Button>
      </div>
    </div>
  );
}
