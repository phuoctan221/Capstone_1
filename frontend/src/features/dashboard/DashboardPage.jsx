import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Flame, Keyboard, Lightbulb, Map, Repeat2 } from "lucide-react";
import clsx from "clsx";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill from "../../components/ui/Pill";
import Callout from "../../components/ui/Callout";
import EmptyState from "../../components/ui/EmptyState";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import { Meter, ProgressRing } from "../../components/ui/Progress";
import BarChart from "../../components/charts/BarChart";
import ChartFrame from "../../components/charts/ChartFrame";
import DomainPill from "../../components/learning/DomainPill";
import { DOMAIN_META, DOMAIN_ORDER, SKILL_META, SKILL_ORDER, domainMeta } from "../../components/learning/meta";
import { useAuth } from "../../auth/AuthProvider";
import { useAsync } from "../../hooks/useAsync";
import { useStartSession } from "../learn/useStartSession";
import { fetchAttention, fetchDashboard, fetchDueCards, fetchForecast } from "../../services/learningService";
import { fetchMasterySummary } from "../../services/progressService";
import { formatDate, formatNumber, greeting } from "../../lib/format";
import styles from "./DashboardPage.module.css";

const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const dayLabel = (iso) => WEEKDAY[new Date(`${iso}T00:00:00`).getDay()];
const firstName = (name) =>
  String(name || "bạn")
    .trim()
    .split(/\s+/)
    .slice(-1)[0];

async function loadDashboard() {
  const [main, mastery, forecast, attention, due] = await Promise.allSettled([
    fetchDashboard(),
    fetchMasterySummary(),
    fetchForecast(7),
    fetchAttention(5, 40),
    fetchDueCards(),
  ]);
  if (main.status === "rejected") throw main.reason;
  const value = (result) => (result.status === "fulfilled" ? result.value : null);
  return {
    ...main.value,
    mastery: value(mastery),
    forecast: value(forecast),
    attention: value(attention),
    due: value(due),
  };
}

function DashboardSkeleton() {
  return (
    <div className={styles.page} role="status" aria-label="Đang tải tổng quan">
      <Skeleton width={360} height={34} />
      <Skeleton width={520} height={16} />
      <div className={styles.rowA}>
        <Skeleton height={240} radius="md" />
        <Skeleton height={240} radius="md" />
      </div>
      <div className={styles.rowA}>
        <Skeleton height={280} radius="md" />
        <Skeleton height={280} radius="md" />
      </div>
    </div>
  );
}

/** SCR-07 Tổng quan. */
export default function DashboardPage() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(loadDashboard, []);
  const { start, starting } = useStartSession();

  const derived = useMemo(() => {
    if (!data) return null;
    const lessons = Array.isArray(data.lessons) ? data.lessons : [];
    const chosen = (user?.interests || []).map((id) => domainMeta(id)?.id).filter(Boolean);
    const domains = DOMAIN_ORDER.filter((id) => chosen.includes(id));
    const next = lessons
      .filter(
        (l) =>
          l.word_count > 0 &&
          !l.completed &&
          l.unlocked !== false &&
          domains.includes(domainMeta(l.topic || l.domain)?.id),
      )
      .sort(
        (a, b) =>
          Number(Boolean(b.recommended)) - Number(Boolean(a.recommended)) ||
          Number(Boolean(a.review_only)) - Number(Boolean(b.review_only)) ||
          (a.order ?? 0) - (b.order ?? 0),
      )[0];
    const dueByDomain = {};
    (Array.isArray(data.due) ? data.due : []).forEach((card) => {
      const id = domainMeta(card.domain)?.id;
      if (id) dueByDomain[id] = (dueByDomain[id] || 0) + 1;
    });
    const byDomain = domains.map((id) => {
      const list = lessons.filter((l) => domainMeta(l.topic || l.domain)?.id === id);
      return {
        id,
        total: list.reduce((sum, l) => sum + (Number(l.word_count) || 0), 0),
        learned: list.reduce((sum, l) => sum + (Number(l.learned_count) || 0), 0),
        due: dueByDomain[id] || 0,
      };
    });
    const skills = data.mastery?.skills || null;
    const averages = skills ? Object.fromEntries(SKILL_ORDER.map((s) => [s, Number(skills[s]?.average) || 0])) : null;
    const weakest = averages ? SKILL_ORDER.reduce((a, b) => (averages[b] < averages[a] ? b : a)) : null;
    return { next, byDomain, averages, weakest, domains };
  }, [data, user?.interests]);

  if (loading && !data) return <DashboardSkeleton />;
  if (error && !data) {
    return (
      <div className={styles.page}>
        <PageHeader title="Tổng quan" />
        <ErrorCallout error={error} onRetry={reload} />
      </div>
    );
  }

  const daily = data.daily || {};
  const progress = data.progress || {};
  const dueCount = Number(data.stats?.due_today ?? daily.due_count ?? 0);
  const newCount = Number(daily.new_count ?? 0);
  const goal = Number(daily.goal || user?.daily_goal || 10);
  const studied = Number(daily.studied_today || 0);
  const minutes = Math.max(1, Math.round((dueCount * 20 + newCount * 45) / 60));
  const { next, byDomain, averages, weakest } = derived;
  const nextName = next ? `${domainMeta(next.topic || next.domain)?.label || next.title} · ${next.level}` : null;
  const learnHref = next
    ? `/learn?domain=${domainMeta(next.topic || next.domain)?.id}&lesson=${next.slug || next.id}`
    : "/learn";

  const leadParts = [];
  leadParts.push(
    dueCount ? `Hôm nay có ${formatNumber(dueCount)} từ đến hạn ôn tập` : "Hôm nay không có từ nào đến hạn ôn tập",
  );
  if (newCount) leadParts.push(`${formatNumber(newCount)} từ mới${nextName ? ` trong lộ trình ${nextName}` : ""}`);

  const forecastDays = data.forecast?.days || [];
  const forecastTotal = forecastDays.reduce((sum, day) => sum + day.count, 0);
  const xp = Number(progress.xp ?? user?.xp ?? 0);
  const floorXp = Number(progress.level_floor_xp);
  const nextXp = progress.next_level_xp === null ? null : Number(progress.next_level_xp);
  const attention = data.attention?.items || [];

  return (
    <div className={styles.page}>
      <PageHeader
        documentTitle="Tổng quan"
        title={`${greeting()}, ${firstName(user?.username)}`}
        lead={`${leadParts.join(" và ")}.`}
        actions={
          <>
            {newCount > 0 && (
              <Button to={learnHref} iconLeft={<Icon as={Map} />}>
                Học {formatNumber(newCount)} từ mới
              </Button>
            )}
            {dueCount > 0 && (
              <Button variant="primary" to="/review" iconLeft={<Icon as={Repeat2} />}>
                Ôn {formatNumber(dueCount)} từ đến hạn
              </Button>
            )}
            {!newCount && !dueCount && (
              <Button variant="primary" to="/learn" iconLeft={<Icon as={Map} />}>
                Mở lộ trình học
              </Button>
            )}
          </>
        }
      />

      <div className={styles.rowA}>
        <Card aria-labelledby="plan-title">
          <CardHeader
            id="plan-title"
            title="Kế hoạch hôm nay"
            action={
              <span>
                Mục tiêu: {formatNumber(goal)} từ/ngày · <Link to="/profile#goals">đổi trong Hồ sơ</Link>
              </span>
            }
          />
          <div className={styles.plan}>
            <ProgressRing value={Math.min(studied, goal)} max={goal} label="Mục tiêu hôm nay" />
            <div className={styles.planBody}>
              <dl className={styles.planStats}>
                <div>
                  <dt>Từ đến hạn ôn</dt>
                  <dd>{formatNumber(dueCount)}</dd>
                </div>
                <div>
                  <dt>Từ mới hôm nay</dt>
                  <dd>{formatNumber(newCount)}</dd>
                </div>
                <div title="Ước tính 20 giây cho mỗi từ ôn và 45 giây cho mỗi từ mới">
                  <dt>Thời gian dự kiến</dt>
                  <dd>~{formatNumber(minutes)} phút</dd>
                </div>
              </dl>
              <Callout tone="ok" icon={Lightbulb}>
                {daily.goal_met
                  ? "Bạn đã đạt mục tiêu hôm nay. Ôn thêm từ đến hạn giúp giữ tỉ lệ nhớ ổn định."
                  : "Ôn từ đến hạn trước khi học từ mới giúp giữ tỉ lệ nhớ ở mức 90%. Từ có khả năng quên cao nhất được đưa lên đầu."}
              </Callout>
            </div>
          </div>
        </Card>

        <Card aria-labelledby="streak-title">
          <CardHeader
            id="streak-title"
            title="Chuỗi ngày học"
            action={
              <Pill tone="warn" icon={<Icon as={Flame} size={14} />}>
                {formatNumber(progress.streak ?? user?.streak ?? 0)} ngày
              </Pill>
            }
          />
          <p className={styles.muted}>Học ít nhất 1 phiên mỗi ngày để giữ chuỗi.</p>
          <ol className={styles.week} aria-label="7 ngày gần nhất">
            {(daily.week || []).map((day) => {
              const isToday = day.date === daily.date;
              return (
                <li key={day.date} className={styles.weekDay}>
                  <span
                    className={clsx(
                      styles.weekBlock,
                      day.studied_flag && styles.weekDone,
                      isToday && !day.studied_flag && styles.weekToday,
                    )}
                    title={`${formatDate(`${day.date}T00:00:00`)}: ${day.studied_flag ? `đã học ${formatNumber(day.studied)} từ` : "chưa học"}`}
                  />
                  <span className={styles.weekLabel}>
                    {dayLabel(day.date)}
                    <span className="sr-only">{day.studied_flag ? ": đã học" : ": chưa học"}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          <div className={styles.level}>
            <div className={styles.levelRow}>
              <span className={styles.muted}>
                Cấp độ {formatNumber(progress.level ?? user?.level ?? 1)}
                {nextXp
                  ? ` · còn ${formatNumber(Math.max(0, nextXp - xp))} XP để lên cấp ${formatNumber((progress.level ?? 1) + 1)}`
                  : ""}
              </span>
              <b className="num">{formatNumber(xp)} XP</b>
            </div>
            {nextXp && Number.isFinite(floorXp) && (
              <Meter
                value={xp - floorXp}
                max={nextXp - floorXp}
                tone="marigold"
                label="Tiến độ lên cấp"
                valueText={`${formatNumber(xp)} trên ${formatNumber(nextXp)} XP`}
              />
            )}
          </div>
        </Card>
      </div>

      <div className={styles.rowA}>
        <Card aria-labelledby="skills-title">
          <CardHeader
            id="skills-title"
            title="Ba kỹ năng của bạn"
            action={averages ? "Trung bình trên các từ đã bắt đầu" : null}
          />
          {averages ? (
            <>
              <div className={styles.skillGrid}>
                {SKILL_ORDER.map((skill) => (
                  <div key={skill} className={clsx(styles.skillCard, weakest === skill && styles.skillWeak)}>
                    <div className={styles.skillHead}>
                      <span className={styles.skillName}>
                        <span className={clsx(styles.dot, styles[skill])} aria-hidden="true" />
                        {SKILL_META[skill].label}
                      </span>
                      {weakest === skill && <Pill tone="warn">Yếu nhất</Pill>}
                    </div>
                    <div className={styles.skillValue}>{formatNumber(Math.round(averages[skill]))}</div>
                    <Meter
                      value={averages[skill]}
                      tone={skill}
                      size="sm"
                      label={`Điểm trung bình ${SKILL_META[skill].label}`}
                    />
                    <span className={styles.muted}>{SKILL_META[skill].format}</span>
                  </div>
                ))}
              </div>
              <div className={styles.skillFoot}>
                <span className={styles.muted}>
                  {data.attention?.total
                    ? `Gợi ý: ${formatNumber(data.attention.total)} từ có ít nhất một kỹ năng dưới 40 điểm.`
                    : "Chưa có từ nào dưới 40 điểm."}
                </span>
                {attention.length > 0 && weakest && (
                  <Button
                    size="sm"
                    iconLeft={<Icon as={Keyboard} size={16} />}
                    loading={starting}
                    onClick={() =>
                      start(
                        { vocabularyIds: attention.map((item) => item.vocabulary_id), skills: [weakest] },
                        {
                          title: `Luyện ${SKILL_META[weakest].label.toLowerCase()}`,
                          subtitle: "Từ cần chú ý",
                          returnTo: "/dashboard",
                        },
                      )
                    }
                  >
                    Luyện {SKILL_META[weakest].label.toLowerCase()} {formatNumber(attention.length)} từ
                  </Button>
                )}
              </div>
            </>
          ) : (
            <EmptyState
              title="Chưa có điểm kỹ năng"
              description="Hoàn thành một phiên học để thấy điểm Nghĩa, Chính tả và Ngữ cảnh."
            >
              <Button variant="primary" to="/learn">
                Bắt đầu học
              </Button>
            </EmptyState>
          )}
        </Card>

        <Card aria-labelledby="forecast-title">
          <CardHeader id="forecast-title" title="Lịch ôn 7 ngày tới" action="Số từ đến hạn mỗi ngày" />
          {forecastDays.length ? (
            <ChartFrame
              summary={`Trong 7 ngày tới có tổng cộng ${formatNumber(forecastTotal)} lượt từ đến hạn; hôm nay ${formatNumber(forecastDays[0]?.count ?? 0)} từ.`}
              table={{
                columns: ["Ngày", "Số từ đến hạn"],
                rows: forecastDays.map((day) => [formatDate(`${day.date}T00:00:00`), formatNumber(day.count)]),
              }}
            >
              <BarChart
                unit="từ"
                data={forecastDays.map((day, index) => ({
                  key: day.date,
                  label: index === 0 ? "Hôm nay" : dayLabel(day.date),
                  value: day.count,
                  highlight: index === 0,
                  tooltip: `${formatDate(`${day.date}T00:00:00`)}: ${formatNumber(day.count)} từ`,
                }))}
              />
            </ChartFrame>
          ) : (
            <p className={styles.muted}>Chưa có lịch ôn. Lịch xuất hiện sau khi bạn học những từ đầu tiên.</p>
          )}
          <p className={clsx(styles.muted, styles.small)}>Lịch do bộ lập lịch FSRS tính với mức nhớ mục tiêu 90%.</p>
        </Card>
      </div>

      <div className={styles.rowB}>
        <Card aria-labelledby="domains-title">
          <CardHeader id="domains-title" title="Theo lĩnh vực" action={<Link to="/learn">Xem lộ trình</Link>} />
          {byDomain.length ? (
            <ul className={styles.domainList}>
              {byDomain.map((item) => {
                const meta = DOMAIN_META[item.id];
                return (
                  <li key={item.id} className={styles.domainRow}>
                    <span className={clsx(styles.domainIcon, styles[`icon-${item.id}`])} aria-hidden="true">
                      <Icon as={meta.icon} />
                    </span>
                    <div className={styles.domainMain}>
                      <Link to={`/learn?domain=${item.id}`} className={styles.domainName}>
                        {meta.label}
                      </Link>
                      <Meter
                        value={item.learned}
                        max={Math.max(1, item.total)}
                        label={`Tiến độ ${meta.label}`}
                        valueText={`${item.learned} trên ${item.total} từ`}
                      />
                    </div>
                    <div className={styles.domainNums}>
                      <span className="num">
                        {formatNumber(item.learned)}/{formatNumber(item.total)} từ
                      </span>
                      {item.due > 0 && <b className="num">{formatNumber(item.due)} đến hạn</b>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="Chưa chọn lĩnh vực" description="Chọn lĩnh vực quan tâm để có lộ trình phù hợp.">
              <Button to="/settings/learning">Chọn lĩnh vực</Button>
            </EmptyState>
          )}
        </Card>

        <Card aria-labelledby="attention-title">
          <CardHeader id="attention-title" title="Từ cần chú ý" action="Có ít nhất một kỹ năng dưới 40 điểm" />
          {attention.length ? (
            <ul className={styles.attention}>
              {attention.map((item) => (
                <li key={item.vocabulary_id} className={styles.attentionRow}>
                  <Link to={`/vocabulary/${item.vocabulary_id}`} className={styles.hw}>
                    {item.word}
                  </Link>
                  <DomainPill domain={item.domain} />
                  <span className={styles.meaning}>{item.meaning}</span>
                  <span className={styles.attSkill}>{SKILL_META[item.weakest_skill]?.label}</span>
                  <Meter
                    value={item.score}
                    tone={item.weakest_skill}
                    size="sm"
                    label={`Điểm ${SKILL_META[item.weakest_skill]?.label}`}
                    className={styles.attMeter}
                  />
                  <b className="num">{formatNumber(Math.round(item.score))}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>Không có từ nào dưới 40 điểm. Tiếp tục duy trì nhé.</p>
          )}
        </Card>
      </div>
      {error && <ErrorCallout error={error} onRetry={reload} title="Chưa làm mới được dữ liệu" />}
    </div>
  );
}
