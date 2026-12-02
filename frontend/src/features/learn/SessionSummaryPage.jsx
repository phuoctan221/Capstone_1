import { useMemo } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { CircleCheck, Clock, Flame, Repeat2, Star, Target } from "lucide-react";
import clsx from "clsx";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader, StatCard } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill from "../../components/ui/Pill";
import Callout from "../../components/ui/Callout";
import DataTable from "../../components/ui/DataTable";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import { ERROR_TYPE_LABEL, SKILL_META, SKILL_ORDER } from "../../components/learning/meta";
import { useAuth } from "../../auth/AuthProvider";
import { useAsync } from "../../hooks/useAsync";
import { useStartSession } from "./useStartSession";
import { fetchSession } from "../../services/learningService";
import { fetchAnswerHistory } from "../../services/progressService";
import { formatNumber, formatSeconds } from "../../lib/format";
import styles from "./SessionSummaryPage.module.css";

function duration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const total = Math.round(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes ? `${minutes} phút ${seconds} giây` : `${seconds} giây`;
}

async function loadSummary(sessionId) {
  const [session, history] = await Promise.all([
    fetchSession(sessionId),
    fetchAnswerHistory({ sessionId, limit: 200 }),
  ]);
  return { session, rows: history.items || [] };
}

/** SCR-16 Tổng kết phiên học. */
export default function SessionSummaryPage() {
  const { sessionId } = useParams();
  const { state } = useLocation();
  const { user } = useAuth();
  const { start, starting } = useStartSession();
  const { data, error, loading, reload } = useAsync(() => loadSummary(sessionId), [sessionId]);

  const stats = useMemo(() => {
    if (!data) return null;
    const rows = [...data.rows].reverse(); // oldest first = question order
    const correct = rows.filter((row) => row.is_correct).length;
    const xp =
      rows.reduce((sum, row) => sum + (Number(row.xp_gained) || 0), 0) + (Number(state?.finish?.xp_gained) || 0);
    const times = rows.map((row) => Number(row.response_time_ms)).filter((ms) => ms > 0);
    const perSkill = SKILL_ORDER.map((skill) => {
      const list = rows.filter((row) => row.skill === skill);
      const scored = list.filter((row) => Number.isFinite(row.score_before) && Number.isFinite(row.score_after));
      return {
        skill,
        count: list.length,
        correct: list.filter((row) => row.is_correct).length,
        change: scored.reduce((sum, row) => sum + (row.score_after - row.score_before), 0),
        hasChange: scored.length > 0,
      };
    }).filter((entry) => entry.count);
    const wrong = rows.filter((row) => !row.is_correct);
    return {
      rows,
      correct,
      xp,
      avgMs: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
      perSkill,
      wrong,
    };
  }, [data, state?.finish?.xp_gained]);

  if (loading) {
    return (
      <div className={styles.page} role="status" aria-label="Đang tổng hợp kết quả">
        <Skeleton width={360} height={34} />
        <div className={styles.stats}>
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} height={110} radius="md" />
          ))}
        </div>
        <Skeleton height={300} radius="md" />
      </div>
    );
  }
  if (error) {
    return (
      <div className={styles.page}>
        <PageHeader title="Kết quả phiên học" />
        <ErrorCallout error={error} onRetry={reload} />
        <Button to="/dashboard">Về Tổng quan</Button>
      </div>
    );
  }

  const session = data.session;
  const isReview = session.kind === "review";
  const total = session.question_count || stats.rows.length;
  const accuracy = total ? Math.round((stats.correct / total) * 100) : 0;
  const elapsed =
    state?.durationMs ??
    (session.finished_at && session.started_at ? new Date(session.finished_at) - new Date(session.started_at) : null);
  const finish = state?.finish;
  const wrongItems = stats.wrong.map((row) => row.exercise_item_id).filter(Boolean);
  const wrongWords = new Set(stats.wrong.map((row) => row.vocabulary_id)).size;

  const lead = [
    elapsed ? `Thời gian: ${duration(elapsed)}` : null,
    Number.isFinite(user?.streak) ? `Chuỗi ${formatNumber(user.streak)} ngày` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={styles.page}>
      <PageHeader
        title={isReview ? "Hoàn thành phiên ôn tập" : "Hoàn thành phiên học"}
        lead={lead || null}
        meta={
          Number.isFinite(user?.streak) && user.streak > 0 ? (
            <Pill tone="warn" icon={<Icon as={Flame} size={14} />}>
              {formatNumber(user.streak)} ngày liên tiếp
            </Pill>
          ) : null
        }
      />

      <div className={styles.stats}>
        <StatCard label="Câu đúng" value={`${formatNumber(stats.correct)}/${formatNumber(total)}`} icon={CircleCheck} />
        <StatCard label="Độ chính xác" value={`${formatNumber(accuracy)}%`} icon={Target} />
        <StatCard
          label="XP nhận được"
          value={`+${formatNumber(stats.xp)}`}
          hint={
            finish?.lesson_completed && finish?.xp_gained
              ? `gồm +${formatNumber(finish.xp_gained)} XP hoàn thành bài`
              : null
          }
          icon={Star}
        />
        <StatCard
          label="Thời gian trả lời trung bình"
          value={stats.avgMs ? formatSeconds(stats.avgMs) : null}
          icon={Clock}
        />
      </div>

      {!isReview && finish && (
        <Callout tone={finish.passed ? "ok" : "info"}>
          {finish.lesson_completed
            ? "Bạn đã hoàn thành bài này. Bài tiếp theo trong lộ trình đã được mở."
            : finish.passed
              ? "Bạn đạt từ 70% trở lên trong phiên này."
              : "Cần đúng từ 70% số câu trong một phiên để hoàn thành bài. Hãy ôn lại các từ sai rồi thử phiên mới."}
        </Callout>
      )}

      {stats.perSkill.length > 0 && (
        <Card aria-labelledby="skill-change">
          <CardHeader
            id="skill-change"
            title="Thay đổi theo kỹ năng"
            subtitle="Chỉ kỹ năng được đo trong từng câu mới thay đổi điểm."
          />
          <ul className={styles.skillRow}>
            {stats.perSkill.map((entry) => (
              <li key={entry.skill} className={styles.skillItem}>
                <span className={styles.skillName}>
                  <span className={clsx(styles.dot, styles[entry.skill])} aria-hidden="true" />
                  {SKILL_META[entry.skill].label}
                </span>
                <span className={styles.muted}>
                  {formatNumber(entry.correct)}/{formatNumber(entry.count)} câu đúng
                </span>
                {entry.hasChange && (
                  <b className={clsx("num", entry.change >= 0 ? styles.up : styles.down)}>
                    {entry.change >= 0 ? "+" : ""}
                    {formatNumber(entry.change)} điểm
                  </b>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <DataTable
        caption="Kết quả từng câu"
        rowKey={(row) => row.id}
        rows={stats.rows}
        empty="Chưa có câu trả lời nào trong phiên này."
        toolbar={<strong>Kết quả từng câu</strong>}
        columns={[
          {
            key: "word",
            header: "Từ",
            render: (row) =>
              row.vocabulary_id ? (
                <Link to={`/vocabulary/${row.vocabulary_id}`} className={styles.hw}>
                  {row.word || "—"}
                </Link>
              ) : (
                row.word
              ),
          },
          {
            key: "skill",
            header: "Kỹ năng",
            render: (row) => <Pill tone={row.skill}>{SKILL_META[row.skill]?.label}</Pill>,
          },
          {
            key: "result",
            header: "Kết quả",
            render: (row) =>
              row.is_correct ? (
                <Pill tone="ok">Đúng</Pill>
              ) : (
                <Pill tone="bad">{row.submitted_answer ? ERROR_TYPE_LABEL[row.error_type] || "Sai" : "Bỏ qua"}</Pill>
              ),
          },
          { key: "submitted_answer", header: "Bạn trả lời", render: (row) => row.submitted_answer || "—" },
          { key: "correct_answer", header: "Đáp án", render: (row) => row.correct_answer || "—" },
          {
            key: "score",
            header: "Điểm",
            align: "right",
            render: (row) =>
              Number.isFinite(row.score_before) && Number.isFinite(row.score_after)
                ? `${Math.round(row.score_before)} → ${Math.round(row.score_after)}`
                : "—",
          },
          {
            key: "time",
            header: "Thời gian",
            align: "right",
            render: (row) => (row.response_time_ms ? formatSeconds(row.response_time_ms) : "—"),
          },
        ]}
      />

      <div className={styles.actions}>
        <Button to="/dashboard">Về Tổng quan</Button>
        {!isReview && session.lesson_id && (
          <Button
            loading={starting}
            onClick={() =>
              start({
                lessonId: session.lesson_id,
                unit: session.unit || undefined,
                skills: session.skills,
                count: total,
              })
            }
          >
            Học {formatNumber(total)} câu tiếp theo
          </Button>
        )}
        {wrongItems.length > 0 ? (
          <Button
            variant="primary"
            iconLeft={<Icon as={Repeat2} />}
            loading={starting}
            onClick={() =>
              start(
                { exerciseItemIds: wrongItems },
                {
                  title: "Ôn lại câu sai",
                  subtitle: `${wrongItems.length} câu của ${wrongWords} từ`,
                  returnTo: "/dashboard",
                },
              )
            }
          >
            Ôn lại {formatNumber(wrongWords)} từ sai ngay
          </Button>
        ) : (
          <Button variant="primary" to="/review">
            Đến hàng đợi ôn tập
          </Button>
        )}
      </div>
    </div>
  );
}
