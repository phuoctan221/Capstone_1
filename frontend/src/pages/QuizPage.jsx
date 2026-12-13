import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { analyzeAllMistakes, fetchLesson, fetchQuiz, submitQuiz } from "../services/lessonService";
import { formatApiError } from "../constants/domains";
import { EmptyState, PageError, PageLoading } from "../components/PageState";
import QuizNextStep from "../components/QuizNextStep";

export default function QuizPage() {
  const { lessonId } = useParams();
  const [params] = useSearchParams();
  const unitParam = params.get("unit");
  const unitQuery = unitParam ? `?unit=${unitParam}` : "";
  const [lesson, setLesson] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [durations, setDurations] = useState({});
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState(null);
  const [analyses, setAnalyses] = useState([]);
  const [analysisStatus, setAnalysisStatus] = useState("idle");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const startedAt = useRef(Date.now());

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchLesson(lessonId, unitParam || undefined), fetchQuiz(lessonId, 10, unitParam || undefined)])
      .then(([lessonData, quizData]) => { if (active) { setLesson(lessonData); setQuestions(quizData?.questions || []); setError(""); } })
      .catch((err) => { if (active) setError(formatApiError(err, "Không thể tạo bài kiểm tra. Có thể bài học thiếu từ vựng.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [lessonId, unitParam, refresh]);

  useEffect(() => { startedAt.current = Date.now(); }, [index]);

  function choose(option) {
    if (submitting) return;
    setAnswers((old) => ({ ...old, [index]: option }));
    setDurations((old) => ({ ...old, [index]: old[index] ?? Math.min(600000, Date.now() - startedAt.current) }));
    setError("");
  }

  async function finish() {
    if (submitting || questions.some((_, i) => answers[i] == null)) return;
    setSubmitting(true); setError("");
    const rows = questions.map((question, i) => ({
      vocabulary_id: question.vocabulary_id,
      question_token: question.question_token,
      user_answer: answers[i],
      response_time_ms: Math.min(600000, Math.max(0, Math.round(durations[i] ?? 0))),
      hint_used: false,
    }));
    try {
      const quizResult = await submitQuiz(lessonId, rows, unitParam || undefined);
      const mistakes = (quizResult.results || []).filter((item) => !item.correct);
      setResult(quizResult);
      setAnalyses([]);
      if (mistakes.length) {
        setAnalysisStatus("loading");
        void analyzeAllMistakes(mistakes.map(({ vocabulary_id, question, correct_answer, user_answer }) => ({
          vocabulary_id, question, correct_answer, user_answer,
        })))
          .then((data) => { setAnalyses(data?.analyses || []); setAnalysisStatus("ready"); })
          .catch(() => { setAnalysisStatus("unavailable"); });
      } else {
        setAnalysisStatus("idle");
      }
    }
    catch (err) { setError(formatApiError(err, "Nộp bài không thành công. Bạn có thể thử lại với cùng các câu hỏi.")); }
    finally { setSubmitting(false); }
  }

  function retry() {
    setResult(null); setAnalyses([]); setAnalysisStatus("idle");
    setAnswers({}); setDurations({}); setIndex(0);
    setRefresh((value) => value + 1);
  }

  if (loading) return <PageLoading label="Đang chuẩn bị bài kiểm tra..."/>;
  if (!lesson || !questions.length) return <div className="sv-page"><div className="sv-breadcrumb"><Link to={`/lessons/${lessonId}${unitQuery}`}>← Quay lại bài học</Link></div>{error ? <PageError message={error} onRetry={() => setRefresh((value)=>value+1)}/> : <EmptyState title="Chưa có câu hỏi" description="Unit cần có ít nhất hai từ vựng để tạo quiz."/>}</div>;
  if (result) {
    const mistakes = (result.results || []).filter((item) => !item.correct);
    const needed = Math.ceil(result.total * 0.7);
    return <div className="sv-page"><div className={`sv-practice-result sv-quiz-result ${result.passed ? "is-passed" : "is-failed"}`}>
      <span className="sv-eyebrow">KẾT QUẢ BÀI KIỂM TRA · UNIT {lesson.unit || 1}</span>
      <div className="sv-score-ring" style={{ "--score": result.percent }} role="img" aria-label={`Đúng ${result.percent}%`}><div><strong>{result.percent}%</strong><span>{result.passed ? "Đạt" : "Chưa đạt"}</span></div></div>
      <h1>{result.percent === 100 ? "Tuyệt đối! Không sai câu nào" : result.passed ? "Bạn đã vượt qua!" : "Gần được rồi, luyện thêm nhé!"}</h1>
      <div className="sv-result-grid"><div><strong>{result.correct}/{result.total}</strong><span>Trả lời đúng</span></div><div><strong>{needed}/{result.total}</strong><span>Cần để đạt</span></div><div><strong>+{result.xp_gained}</strong><span>XP nhận được</span></div></div>
      <QuizNextStep lessonId={lessonId} lesson={lesson} result={result} onRetry={retry}/>
      {mistakes.length > 0 && <section className="sv-mistake-review"><div className="sv-mistake-review-head"><div><span className="sv-eyebrow">ÔN LẠI CÂU SAI</span><h2>{result.wrong_count} câu cần xem lại</h2></div>{analysisStatus === "loading" && <span className="sv-ai-status">AI đang phân tích lỗi...</span>}</div>
        {mistakes.map((item, index) => { const analysis = analyses[index]; return <article className="sv-mistake-card" key={`${item.vocabulary_id}-${index}`}><p className="sv-mistake-question">{item.question || "Câu hỏi bài kiểm tra"}</p><div className="sv-mistake-answer wrong"><span>Bạn chọn</span><strong>{item.user_answer || "Chưa trả lời"}</strong></div><div className="sv-mistake-answer correct"><span>Đáp án đúng</span><strong>{item.correct_answer}</strong></div>{analysisStatus === "ready" && analysis ? <div className="sv-ai-analysis"><strong>AI nhận xét · {analysis.error_type}</strong><p>{analysis.what_went_wrong}</p><p>{analysis.explanation}</p>{analysis.example && <p><b>Ví dụ:</b> {analysis.example}</p>}{analysis.tip && <p><b>Mẹo:</b> {analysis.tip}</p>}</div> : analysisStatus === "unavailable" || (analysisStatus === "ready" && !analysis) ? <p className="sv-ai-unavailable">AI chưa thể phân tích câu này. Bạn vẫn có thể học lại với đáp án đúng ở trên.</p> : null}</article>; })}
      </section>}
    </div></div>;
  }

  const question = questions[index];
  const answeredCount = questions.filter((_, i) => answers[i] !== undefined).length;
  return <div className="sv-page sv-practice-page"><div className="sv-practice-top"><Link className="sv-back-link" to={`/lessons/${lessonId}${unitQuery}`}>← Thoát kiểm tra</Link><span className="sv-level-tag">Quiz · {index+1}/{questions.length}</span></div><div className="sv-progress-track"><div style={{width:`${(index+1)/questions.length*100}%`}}/></div>
    <div className="sv-practice-panel"><div className="sv-practice-heading"><span className="sv-eyebrow">KIỂM TRA CUỐI BÀI · {lesson.title}</span><span className="sv-question-number">{String(index+1).padStart(2,"0")}</span></div><h1>{question.question}</h1><p className="sv-practice-tip">Chọn đáp án bạn cho là chính xác.</p><div className="sv-options-grid">{(question.options || []).map((option, i) => <button key={`${i}-${option}`} className={`sv-option${answers[index] === option ? " selected" : ""}`} onClick={() => choose(option)} disabled={submitting}><span className="sv-option-letter">{String.fromCharCode(65+i)}</span>{option}</button>)}</div>
      {error && <div className="sv-notice sv-notice-error" role="alert">{error}</div>}
      <div className="sv-quiz-footer"><button className="sv-btn sv-btn-outline" onClick={() => setIndex((value)=>Math.max(0,value-1))} disabled={index===0 || submitting}>← Câu trước</button><span className="sv-muted-small">Đã trả lời {answeredCount}/{questions.length}</span>{index + 1 < questions.length ? <button className="sv-btn sv-btn-primary" disabled={answers[index] === undefined || submitting} onClick={() => setIndex((value)=>value+1)}>Câu tiếp →</button> : <button className="sv-btn sv-btn-primary" disabled={answeredCount < questions.length || submitting} onClick={finish}>{submitting ? "Đang nộp..." : "Nộp bài →"}</button>}</div>
    </div>
  </div>;
}
