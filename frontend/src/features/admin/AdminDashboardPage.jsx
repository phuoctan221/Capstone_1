import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ListChecks, MessageSquareText, Users } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader, StatCard } from "../../components/ui/Card";
import SegmentedControl from "../../components/ui/SegmentedControl";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import Pill from "../../components/ui/Pill";
import Avatar from "../../components/ui/Avatar";
import BarChart from "../../components/charts/BarChart";
import ChartFrame from "../../components/charts/ChartFrame";
import { DOMAIN_META, DOMAIN_ORDER, SKILL_META, SKILL_ORDER } from "../../components/learning/meta";
import { useAsync } from "../../hooks/useAsync";
import api from "../../services/api";
import { fetchAdminStats } from "../../services/adminService";
import { formatDate, formatNumber, formatRelative } from "../../lib/format";
import styles from "./admin.module.css";

async function fetchActivity(days) {
  const { data } = await api.get("/admin/activity", { params: { days, tz_offset: -new Date().getTimezoneOffset() } });
  return data;
}

const shortDate = (iso) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};

/** SCR-22 Tổng quan hệ thống (admin). Only real numbers — no invented health metrics. */
export default function AdminDashboardPage() {
  const [days, setDays] = useState(7);
  const stats = useAsync(fetchAdminStats, []);
  const activity = useAsync(() => fetchActivity(days), [days], { keepData: true });

  if (stats.loading) {
    return (
      <div className={styles.page} role="status" aria-label="Đang tải số liệu">
        <Skeleton width={280} height={34} />
        <div className={styles.stats}>
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} height={110} radius="md" />
          ))}
        </div>
        <Skeleton height={300} radius="md" />
      </div>
    );
  }
  if (stats.error) {
    return (
      <div className={styles.page}>
        <PageHeader title="Tổng quan hệ thống" />
        <ErrorCallout error={stats.error} onRetry={stats.reload} />
      </div>
    );
  }

  const s = stats.data;
  const today = activity.data?.today;
  const series = activity.data?.days || [];
  const totalAnswers = series.reduce((sum, day) => sum + day.answers, 0);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Tổng quan hệ thống"
        lead="Số liệu thật từ cơ sở dữ liệu: người dùng, nội dung và hoạt động học."
        actions={
          <SegmentedControl
            label="Khoảng thời gian"
            value={days}
            onChange={setDays}
            options={[
              { value: 7, label: "7 ngày" },
              { value: 30, label: "30 ngày" },
            ]}
          />
        }
      />

      <div className={styles.stats}>
        <StatCard
          label="Người dùng"
          value={formatNumber(s.users?.total)}
          hint={`${formatNumber(s.users?.admins)} quản trị viên · ${formatNumber(s.users?.regular)} học viên`}
          icon={Users}
        />
        <StatCard
          label="Từ vựng trong kho"
          value={formatNumber(s.vocabularies?.total)}
          hint="Trên 3 lĩnh vực"
          icon={BookOpen}
        />
        <StatCard
          label="Câu hỏi đang dùng"
          value={formatNumber(s.exercises?.active)}
          hint={`${formatNumber(s.lessons?.with_exercises)}/${formatNumber(s.lessons?.total)} bài đã có câu hỏi`}
          icon={ListChecks}
        />
        <StatCard
          label="Câu trả lời hôm nay"
          value={today ? formatNumber(today.answers) : null}
          hint={today ? `${formatNumber(today.active_users)} người học hoạt động` : "Đang tải"}
          icon={MessageSquareText}
        />
      </div>

      <div className={styles.row}>
        <Card aria-labelledby="activity-title">
          <CardHeader
            id="activity-title"
            title="Hoạt động học"
            subtitle={`Lượt trả lời mỗi ngày · ${days} ngày gần nhất`}
          />
          {activity.error && <ErrorCallout error={activity.error} onRetry={activity.reload} />}
          {series.length > 0 && (
            <ChartFrame
              summary={`${formatNumber(totalAnswers)} lượt trả lời trong ${days} ngày; hôm nay ${formatNumber(today?.answers ?? 0)}.`}
              table={{
                columns: ["Ngày", "Trả lời", "Đúng", "Ôn thẻ", "Người học", "Đăng ký mới"],
                rows: series.map((day) => [
                  formatDate(`${day.date}T00:00:00`),
                  formatNumber(day.answers),
                  formatNumber(day.correct),
                  formatNumber(day.reviews),
                  formatNumber(day.active_users),
                  formatNumber(day.signups),
                ]),
              }}
            >
              <BarChart
                unit="lượt"
                data={series.map((day, index) => ({
                  key: day.date,
                  label: days <= 7 || index % 5 === 0 || index === series.length - 1 ? shortDate(day.date) : "",
                  value: day.answers,
                  highlight: index === series.length - 1,
                  tooltip: `${formatDate(`${day.date}T00:00:00`)}: ${formatNumber(day.answers)} lượt · ${formatNumber(day.active_users)} người học`,
                }))}
              />
            </ChartFrame>
          )}
        </Card>

        <Card aria-labelledby="content-title">
          <CardHeader
            id="content-title"
            title="Chất lượng nội dung"
            action={<Link to="/admin/vocabulary">Mở kho từ</Link>}
          />
          <ul className={styles.list}>
            {DOMAIN_ORDER.map((id) => (
              <li key={id}>
                <span>{DOMAIN_META[id].label}</span>
                <b>{formatNumber(s.vocabularies?.by_domain?.[id] ?? 0)} từ</b>
              </li>
            ))}
            {SKILL_ORDER.map((skill) => (
              <li key={skill}>
                <span>Câu hỏi {SKILL_META[skill].label}</span>
                <b>{formatNumber(s.exercises?.by_skill?.[skill] ?? 0)}</b>
              </li>
            ))}
            <li>
              <span>Bài học có ngân hàng câu hỏi</span>
              <b>
                {formatNumber(s.lessons?.with_exercises)}/{formatNumber(s.lessons?.total)}
              </b>
            </li>
          </ul>
        </Card>
      </div>

      <div className={styles.row}>
        <Card aria-labelledby="recent-title">
          <CardHeader id="recent-title" title="Người dùng mới" action={<Link to="/admin/users">Xem tất cả</Link>} />
          <ul className={styles.list}>
            {(s.users?.recent || []).map((user) => (
              <li key={user.id}>
                <span className={styles.userCell}>
                  <Avatar user={user} size="sm" />
                  <div>
                    <strong>{user.username || user.email}</strong>
                    <span>{user.email}</span>
                  </div>
                </span>
                <span className={styles.muted}>{formatRelative(user.created_at)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card aria-labelledby="services-title">
          <CardHeader
            id="services-title"
            title="Cấu hình dịch vụ mở rộng"
            subtitle="Trạng thái cấu hình, không phải giám sát thời gian thực."
          />
          <ul className={styles.list}>
            <li>
              <span>AI (Gemini) · Truyện AI, phân tích lỗi</span>
              <Pill tone={s.services?.gemini?.configured ? "ok" : "warn"}>
                {s.services?.gemini?.configured ? "Đã cấu hình" : "Chưa cấu hình"}
              </Pill>
            </li>
            <li>
              <span>Chấm phát âm ({s.services?.pronunciation?.provider || "—"})</span>
              <Pill tone={s.services?.pronunciation?.ready ? "ok" : "warn"}>
                {s.services?.pronunciation?.ready ? "Sẵn sàng" : "Chưa có khóa API"}
              </Pill>
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
