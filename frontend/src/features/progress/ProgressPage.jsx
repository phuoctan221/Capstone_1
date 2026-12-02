import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, CircleCheck, MessageSquareText, Target } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader, StatCard } from "../../components/ui/Card";
import SegmentedControl from "../../components/ui/SegmentedControl";
import Select from "../../components/ui/Select";
import Input from "../../components/ui/Input";
import DataTable from "../../components/ui/DataTable";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import { CefrBadge } from "../../components/ui/Pill";
import Pill from "../../components/ui/Pill";
import ChartFrame, { LegendItem } from "../../components/charts/ChartFrame";
import LineChart from "../../components/charts/LineChart";
import StackedBars from "../../components/charts/StackedBars";
import Heatmap from "../../components/charts/Heatmap";
import DomainPill from "../../components/learning/DomainPill";
import { DOMAIN_META, DOMAIN_ORDER, SKILL_META, SKILL_ORDER, WORD_STATUS } from "../../components/learning/meta";
import { useAsync } from "../../hooks/useAsync";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { fetchProgressSummary, fetchTimeline } from "../../services/progressService";
import { fetchVocabularies } from "../../services/vocabularyService";
import { formatDate, formatNumber } from "../../lib/format";
import styles from "./ProgressPage.module.css";

const SKILL_COLORS = { meaning: "#5B4BDB", spelling: "#C8711C", context: "#0E8FA3" };
// Validated with the dataviz palette checker (light surface): all checks pass.
const STATUS_SEGMENTS = [
  { id: "mastered", label: "Thành thạo", color: "#0F8A5F" },
  { id: "learning", label: "Đang học", color: "#2563EB" },
  { id: "due", label: "Đến hạn", color: "#B7791F" },
];
const PERIODS = [
  { value: 7, label: "7 ngày" },
  { value: 30, label: "30 ngày" },
  { value: 90, label: "90 ngày" },
];

const shortDate = (iso) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};

async function loadOverview() {
  const statusFacet = (status) =>
    fetchVocabularies({ page: 1, page_size: 1, with_facets: true, ...(status && { status }) }).then(
      (r) => r.facets?.domains || {},
    );
  const [summary, activity, all, mastered, learning, due] = await Promise.all([
    fetchProgressSummary(),
    fetchTimeline(182),
    statusFacet(null),
    statusFacet("mastered"),
    statusFacet("learning"),
    statusFacet("due"),
  ]);
  return { summary, activity: activity.days || [], byStatus: { all, mastered, learning, due } };
}

/** SCR-19 Tiến độ. */
export default function ProgressPage() {
  const [period, setPeriod] = useState(30);
  const overview = useAsync(loadOverview, []);
  const trend = useAsync(() => fetchTimeline(period), [period], { keepData: true });

  const [wordStatus, setWordStatus] = useState("learning");
  const [wordSearch, setWordSearch] = useState("");
  const [wordPage, setWordPage] = useState(1);
  const debouncedSearch = useDebouncedValue(wordSearch, 250);
  const words = useAsync(
    () =>
      fetchVocabularies({
        page: wordPage,
        page_size: 20,
        status: wordStatus,
        with_state: true,
        sort: "az",
        ...(debouncedSearch.trim() && { search: debouncedSearch.trim() }),
      }),
    [wordStatus, debouncedSearch, wordPage],
    { keepData: true },
  );

  const periodStats = useMemo(() => {
    const days = trend.data?.days || [];
    const answers = days.reduce((sum, day) => sum + day.answers, 0);
    const correct = days.reduce((sum, day) => sum + day.correct, 0);
    const active = days.filter((day) => day.answers || day.reviews).length;
    return { answers, correct, active, accuracy: answers ? Math.round((correct / answers) * 100) : null };
  }, [trend.data]);

  if (overview.loading) {
    return (
      <div className={styles.page} role="status" aria-label="Đang tải tiến độ">
        <Skeleton width={240} height={34} />
        <div className={styles.stats}>
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} height={110} radius="md" />
          ))}
        </div>
        <Skeleton height={300} radius="md" />
      </div>
    );
  }
  if (overview.error) {
    return (
      <div className={styles.page}>
        <PageHeader title="Tiến độ" />
        <ErrorCallout error={overview.error} onRetry={overview.reload} />
      </div>
    );
  }

  const { summary, activity, byStatus } = overview.data;
  const days = trend.data?.days || [];
  const series = SKILL_ORDER.map((skill) => ({
    id: skill,
    label: SKILL_META[skill].label,
    color: SKILL_COLORS[skill],
    values: days.map((day) => day.skills?.[skill]?.avg_score ?? null),
  }));
  const lastValue = (values) => [...values].reverse().find((value) => value !== null);
  const trendSummary = series
    .map((item) => {
      const value = lastValue(item.values);
      return value === undefined ? `${item.label}: chưa có dữ liệu` : `${item.label} gần nhất ${Math.round(value)}`;
    })
    .join("; ");

  const domainRows = DOMAIN_ORDER.filter((id) => byStatus.all[id]).map((id) => ({
    id,
    label: DOMAIN_META[id].label,
    total: byStatus.all[id],
    values: { mastered: byStatus.mastered[id] || 0, learning: byStatus.learning[id] || 0, due: byStatus.due[id] || 0 },
  }));
  const heatDays = activity.map((day) => ({ date: day.date, value: day.answers + day.reviews }));
  const activeDays = heatDays.filter((day) => day.value).length;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Tiến độ"
        lead="Theo dõi điểm ba kỹ năng, số từ theo lĩnh vực và thói quen học của bạn."
        actions={<SegmentedControl label="Khoảng thời gian" value={period} onChange={setPeriod} options={PERIODS} />}
      />

      <div className={styles.stats}>
        <StatCard label="Từ đã học" value={formatNumber(summary.words_learned)} icon={BookOpen} />
        <StatCard
          label="Từ thành thạo"
          value={formatNumber(summary.words_mastered)}
          hint="Cả ba kỹ năng từ 80 điểm"
          icon={CircleCheck}
        />
        <StatCard
          label={`Độ chính xác · ${period} ngày`}
          value={periodStats.accuracy === null ? null : `${formatNumber(periodStats.accuracy)}%`}
          hint={
            periodStats.answers
              ? `${formatNumber(periodStats.correct)}/${formatNumber(periodStats.answers)} câu đúng`
              : "Chưa có câu trả lời"
          }
          icon={Target}
        />
        <StatCard
          label={`Lượt trả lời · ${period} ngày`}
          value={formatNumber(periodStats.answers)}
          hint={`${formatNumber(periodStats.active)} ngày có học`}
          icon={MessageSquareText}
        />
      </div>

      <div className={styles.row}>
        <Card aria-labelledby="trend-title">
          <CardHeader
            id="trend-title"
            title="Xu hướng ba kỹ năng"
            subtitle="Điểm trung bình sau các câu trả lời trong ngày (0–100)"
          />
          {days.some((day) => day.answers) ? (
            <ChartFrame
              summary={`Xu hướng điểm kỹ năng trong ${period} ngày: ${trendSummary}.`}
              legend={SKILL_ORDER.map((skill) => (
                <LegendItem key={skill} color={SKILL_COLORS[skill]} label={SKILL_META[skill].label} shape="line" />
              ))}
              table={{
                columns: ["Ngày", ...SKILL_ORDER.map((s) => SKILL_META[s].label)],
                rows: days
                  .filter((day) => day.answers)
                  .map((day) => [
                    formatDate(`${day.date}T00:00:00`),
                    ...SKILL_ORDER.map((s) =>
                      day.skills?.[s]?.avg_score == null ? "—" : formatNumber(day.skills[s].avg_score),
                    ),
                  ]),
              }}
            >
              <LineChart labels={days.map((day) => shortDate(day.date))} series={series} />
            </ChartFrame>
          ) : (
            <p className={styles.muted}>Chưa có câu trả lời trong {period} ngày qua.</p>
          )}
        </Card>

        <Card aria-labelledby="domain-title">
          <CardHeader
            id="domain-title"
            title="Theo lĩnh vực"
            subtitle="Số từ theo trạng thái trên tổng số từ của lĩnh vực"
          />
          <ChartFrame
            summary={domainRows
              .map(
                (row) =>
                  `${row.label}: ${row.values.mastered} thành thạo, ${row.values.learning} đang học, ${row.values.due} đến hạn trên ${row.total} từ`,
              )
              .join("; ")}
            legend={STATUS_SEGMENTS.map((seg) => (
              <LegendItem key={seg.id} color={seg.color} label={seg.label} />
            ))}
            table={{
              columns: ["Lĩnh vực", "Thành thạo", "Đang học", "Đến hạn", "Tổng số từ"],
              rows: domainRows.map((row) => [
                row.label,
                formatNumber(row.values.mastered),
                formatNumber(row.values.learning),
                formatNumber(row.values.due),
                formatNumber(row.total),
              ]),
            }}
          >
            <StackedBars segments={STATUS_SEGMENTS} rows={domainRows} />
          </ChartFrame>
        </Card>
      </div>

      <Card aria-labelledby="heat-title">
        <CardHeader
          id="heat-title"
          title="Hoạt động 6 tháng"
          subtitle={`${formatNumber(activeDays)} ngày có học · mỗi ô là một ngày (câu trả lời + lượt ôn thẻ)`}
        />
        <ChartFrame
          summary={`Trong 6 tháng qua bạn học ${activeDays} ngày, tổng ${formatNumber(heatDays.reduce((s, d) => s + d.value, 0))} lượt.`}
        >
          <Heatmap days={heatDays} />
        </ChartFrame>
      </Card>

      <section aria-labelledby="words-title" className={styles.words}>
        <h2 id="words-title" className={styles.sectionTitle}>
          Điểm theo từng từ
        </h2>
        <DataTable
          caption="Điểm ba kỹ năng theo từng từ"
          rowKey={(row) => row.id}
          rows={words.data?.items || []}
          loading={words.loading && !words.data}
          page={wordPage}
          total={words.data?.total ?? 0}
          onPageChange={setWordPage}
          empty={words.error ? words.error.message : "Không có từ nào ở trạng thái này."}
          toolbar={
            <div className={styles.toolbar}>
              <Select
                label="Trạng thái"
                labelHidden
                size="sm"
                value={wordStatus}
                onChange={(event) => {
                  setWordStatus(event.target.value);
                  setWordPage(1);
                }}
                options={["learning", "due", "mastered"].map((id) => ({ value: id, label: WORD_STATUS[id].label }))}
              />
              <Input
                label="Tìm trong danh sách"
                labelHidden
                size="sm"
                type="search"
                placeholder="Tìm từ…"
                value={wordSearch}
                onChange={(event) => {
                  setWordSearch(event.target.value);
                  setWordPage(1);
                }}
              />
            </div>
          }
          columns={[
            {
              key: "word",
              header: "Từ",
              render: (row) => (
                <Link to={`/vocabulary/${row.id}`} className={styles.hw}>
                  {row.word}
                </Link>
              ),
            },
            { key: "domain", header: "Lĩnh vực", render: (row) => <DomainPill domain={row.domain} /> },
            { key: "level", header: "CEFR", render: (row) => <CefrBadge level={row.level} /> },
            ...SKILL_ORDER.map((skill) => ({
              key: skill,
              header: SKILL_META[skill].label,
              align: "right",
              render: (row) => formatNumber(Math.round(row.user_state?.mastery?.[skill] ?? 0)),
            })),
            {
              key: "status",
              header: "Trạng thái",
              render: (row) => {
                const meta = WORD_STATUS[row.user_state?.status];
                return meta ? <Pill tone={meta.tone}>{meta.label}</Pill> : "—";
              },
            },
          ]}
        />
      </section>
    </div>
  );
}
