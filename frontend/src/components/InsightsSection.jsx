import { Link } from "react-router-dom";
import { SKILLS, domainOf, clampPercent } from "../constants/domains";
import { SectionHeading } from "./PageState";

const SKILL_META = Object.fromEntries(SKILLS.map((skill) => [skill.id, skill]));

function pct(part, total) {
  return total ? clampPercent((part / total) * 100) : 0;
}

function weekdayLabel(iso, index) {
  if (index === 0) return "Nay";
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][date.getDay()];
}

function MasteryFunnel({ funnel }) {
  const total = funnel?.total || 0;
  if (!total) {
    return <p className="sv-ins-empty">Chưa có từ nào. Hãy bắt đầu một bài học để theo dõi mức độ thành thạo.</p>;
  }
  const parts = [
    { key: "mastered", label: "Đã thành thạo", value: funnel.mastered, tone: "green" },
    { key: "learning", label: "Đang học", value: funnel.learning, tone: "blue" },
    { key: "new", label: "Mới", value: funnel.new, tone: "gray" },
  ];
  return (
    <>
      <div className="sv-ins-stack" role="img" aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(", ")}>
        {parts.map((part) => part.value > 0 && (
          <span key={part.key} className={`sv-ins-seg sv-tone-${part.tone}`} style={{ width: `${pct(part.value, total)}%` }} />
        ))}
      </div>
      <ul className="sv-ins-legend">
        {parts.map((part) => (
          <li key={part.key}>
            <i className={`sv-ins-dot sv-tone-${part.tone}`} />
            <span>{part.label}</span>
            <b>{part.value}</b>
            <small>{Math.round(pct(part.value, total))}%</small>
          </li>
        ))}
      </ul>
    </>
  );
}

function SkillBars({ skills, weakest }) {
  const hasData = (skills || []).some((skill) => skill.total > 0);
  if (!hasData) {
    return <p className="sv-ins-empty">Làm vài bài tập để xem độ chính xác theo từng kỹ năng.</p>;
  }
  return (
    <>
      <div className="sv-ins-skills">
        {skills.map((skill) => {
          const meta = SKILL_META[skill.skill] || {};
          const value = skill.accuracy;
          return (
            <div key={skill.skill} className="sv-ins-skill">
              <div className="sv-ins-skill-head">
                <span>{meta.glyph} {meta.label || skill.skill}</span>
                <b>{value == null ? "—" : `${Math.round(value)}%`}</b>
              </div>
              <div className="sv-ins-bar"><span className={`sv-tone-${meta.tone || "blue"}`} style={{ width: `${clampPercent(value)}%` }} /></div>
              <small>{skill.total} câu đã làm · điểm thành thạo TB {Math.round(skill.avg_mastery)}/100</small>
            </div>
          );
        })}
      </div>
      {weakest && <p className="sv-ins-tip">Kỹ năng cần luyện thêm: <strong>{SKILL_META[weakest]?.label || weakest}</strong> ({SKILL_META[weakest]?.subtitle}).</p>}
    </>
  );
}

function WeakWords({ words }) {
  if (!words?.length) {
    return <p className="sv-ins-empty">Chưa có từ nào bạn hay làm sai. Tiếp tục phát huy!</p>;
  }
  const max = Math.max(...words.map((w) => w.wrong), 1);
  return (
    <>
      <ol className="sv-ins-weak">
        {words.map((item) => (
          <li key={item.vocabulary_id}>
            <div>
              <strong>{item.word}</strong>
              <small>{item.meaning}</small>
            </div>
            <div className="sv-ins-weak-count">
              <div className="sv-ins-bar sv-ins-bar-thin"><span className="sv-tone-red" style={{ width: `${pct(item.wrong, max)}%` }} /></div>
              <b>{item.wrong} lần sai</b>
            </div>
          </li>
        ))}
      </ol>
      <Link className="sv-btn sv-btn-primary sv-btn-full" to="/flashcards">Luyện lại các từ này →</Link>
    </>
  );
}

function CefrProgress({ levelProgress }) {
  if (!levelProgress) {
    return <p className="sv-ins-empty">Chọn lĩnh vực quan tâm để xem tiến độ lộ trình.</p>;
  }
  const percent = Math.round(levelProgress.percent);
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  return (
    <>
      <div className="sv-ins-cefr">
        <svg viewBox="0 0 80 80" width="92" height="92" role="img" aria-label={`Hoàn thành ${percent}%`}>
          <circle cx="40" cy="40" r={radius} className="sv-ins-ring-bg" />
          <circle cx="40" cy="40" r={radius} className="sv-ins-ring" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)} transform="rotate(-90 40 40)" />
          <text x="40" y="45" textAnchor="middle" className="sv-ins-ring-text">{percent}%</text>
        </svg>
        <div>
          <strong>{levelProgress.allCompleted ? "Hoàn thành lộ trình" : `${levelProgress.targetLevel || "Cấp độ hiện tại"}${levelProgress.nextLevel ? ` → ${levelProgress.nextLevel}` : ""}`}</strong>
          <small>{levelProgress.learned}/{levelProgress.total} từ{levelProgress.remaining > 0 ? ` · còn ${levelProgress.remaining} từ` : ""}</small>
          {levelProgress.assessmentRequired && <small className="sv-ins-tip-inline">Sẵn sàng làm Level Assessment</small>}
        </div>
      </div>
      <div className="sv-ins-domains">
        {levelProgress.items.map((item) => {
          const value = item.completed ? 100 : pct(item.learned, item.total);
          const body = (
            <>
              <div className="sv-ins-skill-head">
                <span>{domainOf(item.domain)?.glyph} {item.label}{item.level ? ` · ${item.level}` : ""}</span>
                <b>{item.completed ? "Xong" : `${item.learned}/${item.total}`}</b>
              </div>
              <div className="sv-ins-bar"><span className={`sv-tone-${item.tone || "blue"}`} style={{ width: `${value}%` }} /></div>
            </>
          );
          return item.href && !item.completed
            ? <Link key={item.domain} to={item.href} className="sv-ins-domain">{body}</Link>
            : <div key={item.domain} className="sv-ins-domain">{body}</div>;
        })}
      </div>
    </>
  );
}

function ReviewForecast({ forecast }) {
  const days = forecast || [];
  const total = days.reduce((sum, day) => sum + day.due, 0);
  const max = Math.max(1, ...days.map((day) => day.due));
  if (!days.length) return null;
  return (
    <>
      <p className="sv-ins-sub">{total > 0 ? `${total} lượt ôn trong 7 ngày tới` : "Chưa có lượt ôn nào được lên lịch."}</p>
      <div className="sv-ins-forecast">
        {days.map((day, index) => (
          <div key={day.date} className="sv-ins-fc-col" title={`${day.date}: ${day.due} từ`}>
            <b>{day.due}</b>
            <div className="sv-ins-fc-track"><span className={index === 0 ? "sv-tone-amber" : "sv-tone-blue"} style={{ height: `${Math.max(day.due ? 8 : 3, (day.due / max) * 100)}%` }} /></div>
            <small>{weekdayLabel(day.date, index)}</small>
          </div>
        ))}
      </div>
    </>
  );
}

export default function InsightsSection({ insights, levelProgress }) {
  if (!insights) return null;
  return (
    <>
      <div className="sv-two-col">
        <section className="sv-panel">
          <SectionHeading eyebrow="TỔNG QUAN" title="Mức độ thành thạo từ vựng" />
          <MasteryFunnel funnel={insights.funnel} />
        </section>
        <section className="sv-panel">
          <SectionHeading eyebrow="KỸ NĂNG" title="Độ chính xác theo kỹ năng" />
          <SkillBars skills={insights.skills} weakest={insights.weakest_skill} />
        </section>
      </div>
      <div className="sv-two-col">
        <section className="sv-panel">
          <SectionHeading eyebrow="LỘ TRÌNH" title="Tiến độ cấp độ CEFR" />
          <CefrProgress levelProgress={levelProgress} />
        </section>
        <section className="sv-panel">
          <SectionHeading eyebrow="CẦN CHÚ Ý" title="Từ bạn hay sai nhất" />
          <WeakWords words={insights.weak_words} />
        </section>
      </div>
      <section className="sv-panel">
        <SectionHeading eyebrow="LỊCH ÔN TẬP" title="Dự báo ôn tập FSRS 7 ngày tới" />
        <ReviewForecast forecast={insights.forecast} />
      </section>
    </>
  );
}
