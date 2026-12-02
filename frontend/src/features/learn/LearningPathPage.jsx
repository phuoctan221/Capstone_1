import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CircleCheck, Lock, Play } from "lucide-react";
import clsx from "clsx";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill from "../../components/ui/Pill";
import Tabs from "../../components/ui/Tabs";
import Select from "../../components/ui/Select";
import SegmentedControl from "../../components/ui/SegmentedControl";
import EmptyState from "../../components/ui/EmptyState";
import ErrorCallout from "../../components/ui/ErrorCallout";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Skeleton from "../../components/ui/Skeleton";
import { Meter } from "../../components/ui/Progress";
import { TriSkill } from "../../components/learning/SkillStrip";
import {
  CEFR_LEVELS,
  DOMAIN_META,
  DOMAIN_ORDER,
  SKILL_META,
  SKILL_ORDER,
  WORD_STATUS,
  domainMeta,
} from "../../components/learning/meta";
import { useAuth } from "../../auth/AuthProvider";
import { useAsync } from "../../hooks/useAsync";
import { useStartSession } from "./useStartSession";
import { fetchLessonWithState, fetchLessons } from "../../services/lessonService";
import { fetchMasterySummary } from "../../services/progressService";
import { formatNumber } from "../../lib/format";
import styles from "./LearningPathPage.module.css";

const levelRank = (level) => CEFR_LEVELS.indexOf(String(level || "").toUpperCase());

async function loadPath() {
  const [lessons, mastery] = await Promise.all([fetchLessons(), fetchMasterySummary().catch(() => null)]);
  return { lessons: Array.isArray(lessons) ? lessons : [], mastery };
}

function unitState(lesson, unit) {
  if (lesson.unlocked === false) return "locked";
  if (unit.completed) return "done";
  if (unit.unlocked === false) return "locked";
  if (unit.index === lesson.next_unit) return "current";
  return "available";
}

function levelStatus(lesson) {
  if (!lesson.word_count) return { label: "Đang cập nhật", tone: "neutral" };
  if (lesson.unlocked === false) {
    return {
      label: lesson.unlock_requirement?.level ? `Mở sau ${lesson.unlock_requirement.level}` : "Chưa mở",
      tone: "neutral",
      locked: true,
    };
  }
  if (lesson.completed && !lesson.assessment_required) return { label: "Đã xong", tone: "ok" };
  if (lesson.review_only) return { label: "Ôn tập", tone: "info" };
  return { label: "Đang học", tone: "brand" };
}

/** SCR-08 Lộ trình học. */
export default function LearningPathPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useAsync(loadPath, []);
  const { start, starting } = useStartSession();
  const [count, setCount] = useState(10);
  const [format, setFormat] = useState("auto");
  const [showAll, setShowAll] = useState(false);
  const [skipTarget, setSkipTarget] = useState(null);

  const chosen = useMemo(() => {
    const ids = (user?.interests || []).map((id) => domainMeta(id)?.id).filter(Boolean);
    return DOMAIN_ORDER.filter((id) => ids.includes(id));
  }, [user?.interests]);

  const domain = chosen.includes(params.get("domain")) ? params.get("domain") : chosen[0];

  const lessons = useMemo(
    () =>
      (data?.lessons || [])
        .filter((lesson) => domainMeta(lesson.topic || lesson.domain)?.id === domain)
        .sort((a, b) => levelRank(a.level) - levelRank(b.level)),
    [data, domain],
  );

  // Selected unit: from the URL, else the recommended lesson's next unit.
  const selected = useMemo(() => {
    const bySlug = lessons.find((lesson) => (lesson.slug || lesson.id) === params.get("lesson"));
    const lesson =
      (bySlug && bySlug.unlocked !== false && bySlug) ||
      lessons.find((l) => l.recommended && l.unlocked !== false && l.word_count) ||
      lessons.find((l) => l.unlocked !== false && l.word_count && !l.completed) ||
      lessons.find((l) => l.unlocked !== false && l.word_count);
    if (!lesson) return null;
    const unitParam = Number(params.get("unit"));
    const unit =
      (bySlug === lesson && lesson.units?.find((u) => u.index === unitParam && u.unlocked !== false)) ||
      lesson.units?.find((u) => u.index === lesson.next_unit) ||
      lesson.units?.[0];
    return unit ? { lesson, unit } : null;
  }, [lessons, params]);

  const slug = selected ? selected.lesson.slug || selected.lesson.id : null;
  const unitIndex = selected?.unit.index;
  const words = useAsync(() => fetchLessonWithState(slug, unitIndex), [slug, unitIndex], { enabled: Boolean(slug) });

  useEffect(() => setShowAll(false), [slug, unitIndex]);

  const averages = data?.mastery?.skills;
  const weakest = averages
    ? SKILL_ORDER.reduce((a, b) => (Number(averages[b]?.average) < Number(averages[a]?.average) ? b : a))
    : null;

  const select = (lesson, unit) =>
    setParams({ domain, lesson: lesson.slug || lesson.id, unit: String(unit.index) }, { replace: true });

  if (loading) {
    return (
      <div className={styles.page} role="status" aria-label="Đang tải lộ trình">
        <Skeleton width={260} height={34} />
        <Skeleton height={42} />
        <div className={styles.layout}>
          <Skeleton height={520} radius="md" />
          <Skeleton height={420} radius="md" />
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className={styles.page}>
        <PageHeader title="Lộ trình học" />
        <ErrorCallout error={error} onRetry={reload} />
      </div>
    );
  }
  if (!chosen.length) {
    return (
      <div className={styles.page}>
        <PageHeader title="Lộ trình học" />
        <Card>
          <EmptyState
            title="Chưa chọn lĩnh vực quan tâm"
            description="Chọn ít nhất một lĩnh vực để lộ trình hiển thị bài học phù hợp."
          >
            <Button variant="primary" to="/settings/learning">
              Chọn lĩnh vực
            </Button>
          </EmptyState>
        </Card>
      </div>
    );
  }

  const tabLevel = (id) => {
    const list = (data.lessons || []).filter((l) => domainMeta(l.topic || l.domain)?.id === id);
    const active =
      list.find((l) => l.recommended) || list.find((l) => l.unlocked !== false && !l.completed && l.word_count);
    return active ? ` · ${active.level}` : "";
  };

  const skills = format === "auto" ? (weakest ? [weakest] : SKILL_ORDER) : format === "all" ? SKILL_ORDER : [format];
  const wordList = words.data?.words || [];
  const newWords = wordList.filter((w) => !w.user_state || w.user_state.status === "new").length;
  const learningWords = wordList.length - newWords;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Lộ trình học"
        lead="Mỗi bài gồm tối đa 15 từ, sắp theo lĩnh vực và cấp độ CEFR. Đúng từ 70% câu trong một phiên để hoàn thành bài."
      />
      <Tabs
        label="Lĩnh vực"
        value={domain}
        onChange={(id) => setParams({ domain: id }, { replace: true })}
        tabs={chosen.map((id) => ({ id, label: `${DOMAIN_META[id].label}${tabLevel(id)}` }))}
      />

      <div className={styles.layout}>
        <Card padding="none" className={styles.levels}>
          {lessons.length === 0 && (
            <EmptyState
              title="Chưa có bài học cho lĩnh vực này"
              description="Nội dung đang được cập nhật. Hãy thử lĩnh vực khác."
            />
          )}
          {lessons.map((lesson) => {
            const status = levelStatus(lesson);
            const lessonSlug = lesson.slug || lesson.id;
            return (
              <section
                key={lessonSlug}
                className={clsx(styles.level, status.locked && styles.levelLocked)}
                aria-labelledby={`lv-${lessonSlug}`}
              >
                <div className={styles.levelHead}>
                  <h2 id={`lv-${lessonSlug}`} className={styles.levelName}>
                    {lesson.level}
                  </h2>
                  <Pill tone={status.tone} icon={status.locked ? <Icon as={Lock} size={13} /> : null}>
                    {status.label}
                  </Pill>
                  {status.locked && lesson.unlock_requirement?.level && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setSkipTarget({
                          domain: lesson.domain || domain,
                          level: lesson.unlock_requirement.level,
                          target: lesson.level,
                        })
                      }
                    >
                      Học vượt
                    </Button>
                  )}
                </div>
                {!lesson.word_count ? (
                  <p className={styles.muted}>
                    Nội dung cấp độ này đang được cập nhật. Bạn vẫn có thể tra cứu từ trong Kho từ vựng.
                  </p>
                ) : (
                  <div className={styles.units}>
                    {(lesson.units || []).map((unit) => {
                      const state = unitState(lesson, unit);
                      const isSelected = selected?.lesson === lesson && selected?.unit.index === unit.index;
                      return (
                        <button
                          key={unit.index}
                          type="button"
                          className={clsx(styles.unit, styles[state], isSelected && styles.selected)}
                          disabled={state === "locked"}
                          aria-pressed={isSelected}
                          onClick={() => select(lesson, unit)}
                        >
                          <span className={styles.unitTop}>
                            <span>Bài {unit.index}</span>
                            {state === "done" && <Icon as={CircleCheck} size={17} label="Đã xong" />}
                            {state === "current" && <Pill tone="brand">Tiếp tục</Pill>}
                            {state === "locked" && <Icon as={Lock} size={15} label="Chưa mở" />}
                          </span>
                          <span className={styles.unitWords}>
                            {formatNumber(unit.learned)}/{formatNumber(unit.word_count)} từ
                          </span>
                          {state === "current" && (
                            <Meter
                              value={unit.learned}
                              max={Math.max(1, unit.word_count)}
                              size="sm"
                              label={`Tiến độ bài ${unit.index}`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
                {lesson.assessment_required && lesson.unlocked !== false && (
                  <Link className={styles.assess} to={`/assessments/${lesson.domain || domain}/${lesson.level}`}>
                    Làm bài kiểm tra cấp độ {lesson.level} để mở {lesson.next_level || "cấp tiếp theo"} →
                  </Link>
                )}
              </section>
            );
          })}
        </Card>

        <div className={styles.side}>
          {selected ? (
            <Card aria-labelledby="unit-title">
              <CardHeader
                id="unit-title"
                title={`Bài ${selected.unit.index} · ${DOMAIN_META[domain].short} ${selected.lesson.level}`}
                subtitle={`${DOMAIN_META[domain].label} · ${selected.lesson.level} · ${formatNumber(selected.unit.word_count)} từ`}
              />
              <div className={styles.form}>
                <div className={styles.field}>
                  <span className={styles.label} id="count-label">
                    Số câu trong phiên
                  </span>
                  <SegmentedControl
                    label="Số câu trong phiên"
                    block
                    value={count}
                    onChange={setCount}
                    options={[5, 10, 15].map((value) => ({ value, label: String(value) }))}
                  />
                </div>
                <Select
                  label="Dạng bài"
                  value={format}
                  onChange={(event) => setFormat(event.target.value)}
                  help={
                    format === "auto"
                      ? weakest
                        ? `Luyện kỹ năng có điểm trung bình thấp nhất của bạn: ${SKILL_META[weakest].label}.`
                        : "Chưa có điểm kỹ năng, phiên sẽ gồm cả ba kỹ năng."
                      : format === "all"
                        ? "Xen kẽ Nghĩa, Chính tả và Ngữ cảnh."
                        : `Chỉ luyện ${SKILL_META[format].label}.`
                  }
                  options={[
                    { value: "auto", label: "Tự động theo kỹ năng yếu nhất" },
                    { value: "all", label: "Cả ba kỹ năng" },
                    ...SKILL_ORDER.map((skill) => ({ value: skill, label: `Chỉ ${SKILL_META[skill].label}` })),
                  ]}
                />
                {words.data && (
                  <dl className={styles.counts}>
                    <div>
                      <dt>Từ mới</dt>
                      <dd>{formatNumber(newWords)}</dd>
                    </div>
                    <div>
                      <dt>Đang học (ôn lại trong bài)</dt>
                      <dd>{formatNumber(learningWords)}</dd>
                    </div>
                  </dl>
                )}
                <Button
                  variant="primary"
                  size="lg"
                  block
                  iconLeft={<Icon as={Play} />}
                  loading={starting}
                  onClick={() =>
                    start(
                      { lessonId: slug, unit: unitIndex, skills, count },
                      {
                        title: `Phiên học · ${DOMAIN_META[domain].short} ${selected.lesson.level}`,
                        subtitle: `Bài ${unitIndex} · ${DOMAIN_META[domain].label}`,
                        returnTo: `/learn?domain=${domain}&lesson=${slug}&unit=${unitIndex}`,
                      },
                    )
                  }
                >
                  Bắt đầu phiên {count} câu
                </Button>
                <Link className={styles.quiz} to={`/lessons/${slug}/quiz?unit=${unitIndex}`}>
                  Làm bài kiểm tra cuối bài (trắc nghiệm)
                </Link>
              </div>
            </Card>
          ) : (
            <Card>
              <EmptyState
                title="Chưa có bài nào mở"
                description="Hoàn thành cấp độ trước hoặc làm bài kiểm tra học vượt."
              />
            </Card>
          )}

          {selected && (
            <Card aria-labelledby="words-title">
              <CardHeader id="words-title" title="Từ trong bài" />
              {words.loading && (
                <div className={styles.wordList} role="status" aria-label="Đang tải từ">
                  {[0, 1, 2, 3].map((key) => (
                    <Skeleton key={key} height={20} />
                  ))}
                </div>
              )}
              {words.error && <ErrorCallout error={words.error} onRetry={words.reload} />}
              {words.data && (
                <>
                  <ul className={styles.wordList}>
                    {(showAll ? wordList : wordList.slice(0, 6)).map((word) => (
                      <li key={word.id} className={styles.wordRow}>
                        <Link to={`/vocabulary/${word.id}`} className={styles.hw} lang="en">
                          {word.word}
                        </Link>
                        {word.user_state && word.user_state.status !== "new" ? (
                          <TriSkill mastery={word.user_state.mastery} />
                        ) : (
                          <span className={styles.muted}>{WORD_STATUS.new.label}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                  {wordList.length > 6 && (
                    <Button variant="ghost" size="sm" onClick={() => setShowAll((value) => !value)}>
                      {showAll ? "Thu gọn" : `Xem đủ ${formatNumber(wordList.length)} từ`}
                    </Button>
                  )}
                </>
              )}
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(skipTarget)}
        tone="primary"
        title="Làm bài kiểm tra để học vượt?"
        description={
          skipTarget
            ? `Bạn sẽ làm bài kiểm tra cấp độ ${skipTarget.level}. Đạt yêu cầu để mở khóa cấp độ ${skipTarget.target}.`
            : ""
        }
        confirmLabel="Làm bài kiểm tra"
        cancelLabel="Ở lại lộ trình"
        onCancel={() => setSkipTarget(null)}
        onConfirm={() => navigate(`/assessments/${skipTarget.domain}/${skipTarget.target}?skip=1&placement=1`)}
      />
    </div>
  );
}
