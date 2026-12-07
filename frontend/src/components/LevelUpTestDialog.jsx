import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useAssessmentRules } from "../hooks/useAssessmentRules";
import { requiredCorrect } from "../services/assessmentRules";

/**
 * Shared "level-up test" dialog for the learning path (/learn) and learning settings.
 * Every number comes from the server rules (GET /assessments/rules), never hard-coded.
 */
export default function LevelUpTestDialog({ open, targetLevel, domains = [], onConfirm, onCancel }) {
  const rules = useAssessmentRules();
  const startRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    startRef.current?.focus();
    const onKey = (event) => { if (event.key === "Escape") onCancel?.(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onCancel]);

  if (!open) return null;

  const level = String(targetLevel || "").toUpperCase();
  const domainText = domains.filter(Boolean).join(", ");
  const { question_count: count, pass_percent: percent, time_limit_minutes: minutes, retry_cooldown_minutes: cooldown } = rules;

  return createPortal(
    <div className="level-up-modal-overlay" onClick={onCancel} role="presentation">
      <div className="level-up-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descId} onClick={(event) => event.stopPropagation()}>
        <div className="level-up-modal-icon" aria-hidden="true">📝</div>
        <h3 id={titleId}>Bài kiểm tra lên {level}</h3>
        <p id={descId}>
          Bài thi gồm từ vựng cấp <strong>{level}</strong>
          {domainText && <> của lĩnh vực <strong>{domainText}</strong></>}.
          {" "}Đạt thì bạn được học ngay cấp <strong>{level}</strong>.
        </p>
        <div className="level-up-modal-details">
          <div className="detail-row"><span>Số câu hỏi:</span><strong>{count} câu</strong></div>
          <div className="detail-row"><span>Điểm cần đạt:</span><strong>{percent}% ({requiredCorrect(count, percent)}/{count} câu đúng)</strong></div>
          <div className="detail-row"><span>Thời gian làm bài:</span><strong>{minutes} phút</strong></div>
          <div className="detail-row"><span>Thời gian chờ thi lại:</span><strong>{cooldown} phút</strong></div>
        </div>
        <p className="level-up-modal-note">Nếu không đạt, bạn có thể thi lại sau {cooldown} phút.</p>
        <div className="level-up-modal-actions">
          <button type="button" className="sv-btn sv-btn-outline" onClick={onCancel}>Hủy</button>
          <button type="button" ref={startRef} className="sv-btn sv-btn-primary" onClick={onConfirm}>Bắt đầu làm bài thi</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
