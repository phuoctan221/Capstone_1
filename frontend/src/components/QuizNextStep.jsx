import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchLessons } from "../services/lessonService";

/** Where to go after a unit quiz: one primary action that matches the result. */
export default function QuizNextStep({ lessonId, lesson, result, onRetry }) {
  const unit = lesson.unit || 1;
  const unitCount = lesson.unit_count || 1;
  const isLastUnit = unit >= unitCount;
  const needsStatus = result.passed && isLastUnit;
  const [status, setStatus] = useState(null);
  const [checking, setChecking] = useState(needsStatus);

  useEffect(() => {
    if (!needsStatus) return undefined;
    let active = true;
    // Read the level state after submitting: has its assessment been passed yet?
    fetchLessons()
      .then((items) => {
        const found = (items || []).find((item) => item.slug === lessonId || item.id === lessonId);
        if (active) setStatus(found || null);
      })
      .catch(() => {})
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [needsStatus, lessonId]);

  let message;
  let primary;
  let secondary = <Link className="sv-btn sv-btn-outline" to="/learn">Về lộ trình</Link>;

  if (!result.passed) {
    const needed = Math.ceil(result.total * 0.7);
    message = `Bạn đúng ${result.correct}/${result.total}, cần ít nhất ${needed}/${result.total} để hoàn thành Unit ${unit}.`;
    primary = <Link className="sv-btn sv-btn-primary" to={`/lessons/${lessonId}?unit=${unit}`}>Luyện lại Unit {unit} →</Link>;
    secondary = <button type="button" className="sv-btn sv-btn-outline" onClick={onRetry}>Làm lại Quiz</button>;
  } else if (!isLastUnit) {
    message = `Bạn đã mở Unit ${unit + 1}.`;
    primary = <Link className="sv-btn sv-btn-primary" to={`/lessons/${lessonId}?unit=${unit + 1}`}>Học Unit {unit + 1} →</Link>;
  } else if (status?.assessment_required) {
    message = `Bạn đã học xong ${lesson.level}. Đạt Level Assessment (≥85%) để mở cấp độ tiếp theo.`;
    primary = <Link className="sv-btn sv-btn-primary" to={`/assessments/${status.domain}/${status.level}`}>Làm Level Assessment →</Link>;
  } else {
    message = checking ? "Đang kiểm tra bước tiếp theo..." : `Bạn đã hoàn thành unit cuối của ${lesson.level}.`;
    primary = <Link className="sv-btn sv-btn-primary" to="/learn">Về lộ trình →</Link>;
    secondary = <Link className="sv-btn sv-btn-outline" to="/dashboard">Xem tổng quan</Link>;
  }

  return (
    <>
      <p className="sv-quiz-next" role="status">{message}</p>
      <div className="sv-result-actions">{secondary}{primary}</div>
    </>
  );
}
