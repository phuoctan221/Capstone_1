import { Link, useParams } from "react-router-dom";
import { History, Play } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill, { CefrBadge } from "../../components/ui/Pill";
import EmptyState from "../../components/ui/EmptyState";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import SkillStrip from "../../components/learning/SkillStrip";
import DomainPill from "../../components/learning/DomainPill";
import SpeakButton from "../../components/learning/SpeakButton";
import HighlightedText from "../../components/learning/HighlightedText";
import { ERROR_TYPE_LABEL, SKILL_META, WORD_STATUS, domainMeta } from "../../components/learning/meta";
import { useAsync } from "../../hooks/useAsync";
import { useStartSession } from "../learn/useStartSession";
import { fetchWordState } from "../../services/learningService";
import { formatDate, formatDateTime, formatFuture, formatNumber, formatRelative } from "../../lib/format";
import styles from "./WordDetailPage.module.css";

const isNum = (value) => value !== null && value !== undefined && Number.isFinite(Number(value));

/** SCR-10 Chi tiết từ. */
export default function WordDetailPage() {
  const { id } = useParams();
  const { data, error, loading, reload } = useAsync(() => fetchWordState(id), [id]);
  const { start, starting } = useStartSession();

  if (loading) {
    return (
      <div className={styles.page} role="status" aria-label="Đang tải từ">
        <Skeleton width={200} height={14} />
        <div className={styles.layout}>
          <Skeleton height={380} radius="md" />
          <Skeleton height={380} radius="md" />
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className={styles.page}>
        <PageHeader
          title="Chi tiết từ"
          crumbs={[{ label: "Kho từ vựng", to: "/vocabulary" }, { label: "Không tìm thấy" }]}
        />
        {error.status === 404 ? (
          <Card>
            <EmptyState
              title="Không tìm thấy từ này"
              description="Từ có thể đã bị xóa khỏi kho. Tìm từ khác trong Kho từ vựng."
            >
              <Button to="/vocabulary">Về Kho từ vựng</Button>
            </EmptyState>
          </Card>
        ) : (
          <ErrorCallout error={error} onRetry={reload} />
        )}
      </div>
    );
  }

  const word = data.vocabulary;
  const state = data.state;
  const domain = domainMeta(word.domain || word.topic);
  const weakest = state?.weakest_skill;
  const fsrs = state?.fsrs || {};
  const status = WORD_STATUS[data.status];
  const started = Boolean(state?.started);

  return (
    <div className={styles.page}>
      <PageHeader
        documentTitle={word.word}
        title={word.word}
        crumbs={[
          { label: "Kho từ vựng", to: "/vocabulary" },
          ...(domain ? [{ label: domain.label, to: `/vocabulary?domain=${domain.id}` }] : []),
          { label: word.word },
        ]}
        className={styles.srHeader}
      />

      <div className={styles.layout}>
        <div className={styles.col}>
          <Card aria-labelledby="entry-title">
            <div className={styles.entryMeta}>
              <CefrBadge level={word.level} />
              {domain && <DomainPill domain={domain.id} full />}
              {status && <Pill tone={status.tone}>{status.label}</Pill>}
            </div>
            <div className={styles.headRow}>
              <h2 id="entry-title" className={styles.headword} lang="en">
                {word.word}
              </h2>
              <SpeakButton text={word.word} />
            </div>
            <p className={styles.sub}>
              {word.phonetic && <span className={styles.ipa}>{word.phonetic}</span>}
              {word.part_of_speech && <span className={styles.pos}>{word.part_of_speech}</span>}
            </p>
            <p className={styles.meaning}>{word.meaning}</p>
            {word.definition && (
              <p className={styles.definition} lang="en">
                {word.definition}
              </p>
            )}

            {word.example && (
              <section className={styles.section} aria-labelledby="examples-title">
                <h3 id="examples-title" className={styles.sectionTitle}>
                  Ví dụ
                </h3>
                <blockquote className={styles.example} lang="en">
                  <HighlightedText text={word.example} terms={word.word} />
                </blockquote>
                {word.example_translation && <p className={styles.muted}>{word.example_translation}</p>}
              </section>
            )}

            {(word.synonyms?.length > 0 || word.antonyms?.length > 0) && (
              <section className={styles.section} aria-label="Từ liên quan">
                {word.synonyms?.length > 0 && (
                  <div className={styles.related}>
                    <h3 className={styles.sectionTitle}>Đồng nghĩa</h3>
                    <div className={styles.pills}>
                      {word.synonyms.map((item) => (
                        <Pill key={item} tone="neutral">
                          {item}
                        </Pill>
                      ))}
                    </div>
                  </div>
                )}
                {word.antonyms?.length > 0 && (
                  <div className={styles.related}>
                    <h3 className={styles.sectionTitle}>Trái nghĩa</h3>
                    <div className={styles.pills}>
                      {word.antonyms.map((item) => (
                        <Pill key={item} tone="neutral">
                          {item}
                        </Pill>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}
            {(word.updated_at || word.created_at) && (
              <p className={styles.provenance}>Cập nhật nội dung: {formatDate(word.updated_at || word.created_at)}</p>
            )}
          </Card>

          {data.recent_attempts?.length > 0 && (
            <Card aria-labelledby="recent-title">
              <CardHeader
                id="recent-title"
                title="Lần trả lời gần đây"
                action={
                  <Link to="/history">
                    <Icon as={History} size={14} /> Xem lịch sử trả lời
                  </Link>
                }
              />
              <ul className={styles.attempts}>
                {data.recent_attempts.map((attempt) => (
                  <li key={attempt.id}>
                    <Pill tone={attempt.skill}>{SKILL_META[attempt.skill]?.label}</Pill>
                    <Pill tone={attempt.is_correct ? "ok" : "bad"}>
                      {attempt.is_correct ? "Đúng" : ERROR_TYPE_LABEL[attempt.error_type] || "Sai"}
                    </Pill>
                    <span className={styles.answer}>{attempt.submitted_answer || "(bỏ qua)"}</span>
                    <span className={styles.muted}>{formatRelative(attempt.answered_at)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className={styles.col}>
          <Card aria-labelledby="mastery-title">
            <CardHeader
              id="mastery-title"
              title="Mức thành thạo"
              action={status ? <Pill tone={status.tone}>{status.label}</Pill> : null}
            />
            {started ? (
              <>
                <SkillStrip mastery={state.mastery} highlight={weakest} size="md" />
                <dl className={styles.kv}>
                  {weakest && (
                    <>
                      <dt>Kỹ năng yếu nhất</dt>
                      <dd>
                        {SKILL_META[weakest].label} · {formatNumber(Math.round(state.mastery[weakest]))}
                      </dd>
                    </>
                  )}
                  <dt>Số lần trả lời</dt>
                  <dd>
                    {formatNumber(state.correct_attempts)}/{formatNumber(state.attempts)} đúng
                  </dd>
                </dl>
                <p className={styles.rule}>
                  Thành thạo khi cả ba kỹ năng đạt từ {formatNumber(state.mastered_threshold ?? 80)} điểm.
                </p>
              </>
            ) : (
              <p className={styles.muted}>Bạn chưa học từ này. Điểm kỹ năng xuất hiện sau câu trả lời đầu tiên.</p>
            )}
            <Button
              variant="primary"
              block
              iconLeft={<Icon as={Play} />}
              loading={starting}
              onClick={() =>
                start(
                  { vocabularyIds: [word.id], ...(weakest ? { skills: [weakest] } : {}) },
                  {
                    title: `Luyện “${word.word}”`,
                    subtitle: weakest ? SKILL_META[weakest].label : "Từ mới",
                    returnTo: `/vocabulary/${word.id}`,
                  },
                )
              }
            >
              {weakest && started ? `Luyện ${SKILL_META[weakest].label.toLowerCase()} từ này` : "Luyện từ này"}
            </Button>
          </Card>

          {started && (
            <Card aria-labelledby="fsrs-title">
              <CardHeader id="fsrs-title" title="Lịch ôn (FSRS)" />
              <dl className={styles.kv}>
                {fsrs.due_at && (
                  <>
                    <dt>Ôn tiếp theo</dt>
                    <dd>
                      {formatDateTime(fsrs.due_at)} <span className={styles.muted}>({formatFuture(fsrs.due_at)})</span>
                    </dd>
                  </>
                )}
                {isNum(fsrs.retrievability) && fsrs.retrievability > 0 && (
                  <>
                    <dt>Khả năng nhớ hiện tại</dt>
                    <dd>{formatNumber(Math.round(fsrs.retrievability * 100))}%</dd>
                  </>
                )}
                {isNum(fsrs.stability) && (
                  <>
                    <dt>Độ bền trí nhớ</dt>
                    <dd>{formatNumber(fsrs.stability, { maximumFractionDigits: 1 })} ngày</dd>
                  </>
                )}
                {isNum(fsrs.difficulty) && (
                  <>
                    <dt>Độ khó</dt>
                    <dd>{formatNumber(fsrs.difficulty, { maximumFractionDigits: 1 })} / 10</dd>
                  </>
                )}
                <dt>Số lần ôn · quên</dt>
                <dd>
                  {formatNumber(state.review_count)} · {formatNumber(state.lapses)}
                </dd>
                {fsrs.last_reviewed_at && (
                  <>
                    <dt>Ôn gần nhất</dt>
                    <dd>{formatDate(fsrs.last_reviewed_at)}</dd>
                  </>
                )}
              </dl>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
