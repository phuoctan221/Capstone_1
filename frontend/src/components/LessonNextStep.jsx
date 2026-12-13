import { Link } from "react-router-dom";

/** One line telling the learner what to do next for a lesson (CEFR level). */
export default function LessonNextStep({ lesson, locked }) {
  const unitCount = lesson.unit_count || 1;
  const nextUnit = lesson.next_unit || 1;
  const slug = lesson.slug || lesson.id;
  const nextLevel = lesson.next_level;
  let text;
  let action = null;

  if (locked) {
    const required = lesson.unlock_requirement?.level;
    if (!required) return null;
    text = `Học xong ${required} và đạt Assessment ${required} (≥85%) để mở ${lesson.level}.`;
  } else if (lesson.assessment_required) {
    text = `Đã xong ${unitCount}/${unitCount} unit. Đạt Assessment (≥85%) để mở ${nextLevel || "cấp độ tiếp theo"}.`;
    action = { to: `/assessments/${lesson.domain}/${lesson.level}`, label: "Làm Assessment" };
  } else if (lesson.completed) {
    text = "Bạn đã hoàn thành cấp độ này.";
  } else if (lesson.review_only) {
    return null;
  } else {
    const goal = nextUnit < unitCount ? `mở Unit ${nextUnit + 1}` : "hoàn thành unit cuối";
    text = `Đạt Quiz Unit ${nextUnit} (≥70%) để ${goal}.`;
    action = { to: `/lessons/${slug}/quiz?unit=${nextUnit}`, label: "Làm Quiz" };
  }

  return (
    <div className="sv-next-step">
      <span><b>Bước tiếp theo:</b> {text}</span>
      {action && <Link to={action.to}>{action.label} →</Link>}
    </div>
  );
}
