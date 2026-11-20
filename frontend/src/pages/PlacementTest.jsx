
import { useState, useEffect, useRef } from "react";
import { completeOnboarding } from "../services/authService";
import { useAuth } from "../hooks/useAuth";

import {
    startPlacementTest,
    submitPlacementTest,
    savePlacementProgress,
    getActivePlacementTest
} from "../services/placementApi";

import PlacementResult from "./PlacementResult";
import PlacementHistory from "./PlacementHistory";
import PlacementPreferences from "./PlacementPreferences";

import "../styles/placement.css";

export default function PlacementTest({ token }) {
    const user = useAuth();

    const [test, setTest] = useState(null);
    const [questions, setQuestions] = useState([]);

    // Giữ nguyên toàn bộ code tiếp theo

    const [answers, setAnswers] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);

    const [timeLeft, setTimeLeft] = useState(1200);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState(null);
    const [showHistory, setShowHistory] = useState(false);
    const [showPreferences, setShowPreferences] = useState(false);

    // Đồng bộ tiến độ ngay cả khi người dùng chọn đáp án liên tiếp.
    const answersRef = useRef([]);
    const revisionRef = useRef(0);
    const saveQueueRef = useRef(Promise.resolve());
    const saveOperationRef = useRef(0);

    const [checkingActive, setCheckingActive] = useState(true);
    const [saveStatus, setSaveStatus] = useState("");
    const [saveError, setSaveError] = useState("");

    // Những request lưu tiến độ được gửi tuần tự, có số revision tăng dần.
    const queueProgressSave = (testId, nextAnswers, nextIndex) => {
        if (!testId) return Promise.resolve();

        const revision = ++revisionRef.current;
        const operation = ++saveOperationRef.current;
        const snapshot = [...nextAnswers];
        setSaveStatus("saving");
        setSaveError("");

        const nextSave = saveQueueRef.current
            .catch(() => { })
            .then(() => savePlacementProgress(
                testId,
                snapshot,
                nextIndex,
                revision,
                token
            ));

        // Không để promise bị từ chối không xử lý khi người dùng thoát trang.
        saveQueueRef.current = nextSave.then(
            () => {
                if (operation === saveOperationRef.current) {
                    setSaveStatus("saved");
                    setSaveError("");
                }
            },
            (err) => {
                if (operation === saveOperationRef.current) {
                    setSaveStatus("error");
                    setSaveError(
                        err?.message || "Không thể lưu bài. Kiểm tra mạng rồi thử lại."
                    );
                }
            }
        );

        return saveQueueRef.current;
    };

    // Tìm bài đang làm của tài khoản khi mở lại trang.
    useEffect(() => {
        let active = true;

        async function restoreActiveTest() {
            setCheckingActive(true);
            try {
                const data = await getActivePlacementTest(token);
                if (!active) return;

                if (data.active && Array.isArray(data.questions) &&
                    data.questions.length === 30 &&
                    Date.parse(data.expires_at) > Date.now()) {

                    const restoredAnswers = Array.isArray(data.answers) &&
                        data.answers.length === data.questions.length
                        ? data.answers
                        : new Array(data.questions.length).fill(null);
                    const restoredIndex = Number.isInteger(data.current_index)
                        ? Math.min(Math.max(data.current_index, 0), data.questions.length - 1)
                        : 0;

                    revisionRef.current = Number.isInteger(data.revision)
                        ? data.revision
                        : 0;
                    answersRef.current = [...restoredAnswers];
                    saveQueueRef.current = Promise.resolve();
                    setTest(data);
                    setQuestions(data.questions);
                    setAnswers(restoredAnswers);
                    setCurrentIndex(restoredIndex);
                    setTimeLeft(Math.max(0, Math.ceil(
                        (Date.parse(data.expires_at) - Date.now()) / 1000
                    )));
                    setShowPreferences(false);
                    setSaveStatus("saved");
                    setSaveError("");
                }
            } catch (err) {
                if (active) {
                    setError(
                        "Không kiểm tra được bài đang làm: " +
                        (err?.message || "Lỗi kết nối")
                    );
                }
            } finally {
                if (active) setCheckingActive(false);
            }
        }

        restoreActiveTest();
        return () => { active = false; };
    }, [token]);


    // Bắt đầu bài kiểm tra
    const handleStart = async (preferences) => {

        if (loading) return;

        try {

            setLoading(true);
            setError("");

            const data = await startPlacementTest(token, preferences);
            sessionStorage.setItem(
                "placement_preferences",
                JSON.stringify({
                    domains: preferences.domains || [],
                    goals: preferences.goals || []
                })
            );

            setShowPreferences(false);
            setTest(data);
            setQuestions(data.questions);

            const emptyAnswers = new Array(data.questions.length).fill(null);
            answersRef.current = emptyAnswers;
            revisionRef.current = 0;
            saveQueueRef.current = Promise.resolve();
            setSaveStatus("");
            setSaveError("");
            setAnswers(emptyAnswers);

            setCurrentIndex(0);

            setTimeLeft(
                Math.max(
                    0,
                    Math.ceil(
                        (Date.parse(data.expires_at) - Date.now()) / 1000
                    )
                )
            );

            setResult(null);

        } catch (err) {

            setError(err.message);

        } finally {

            setLoading(false);
        }
    };

    // Đồng hồ đếm ngược
    useEffect(() => {

        if (!test || result) return;

        const updateTime = () => {

            const remaining = Math.max(
                0,
                Math.ceil(
                    (Date.parse(test.expires_at) - Date.now()) / 1000
                )
            );

            setTimeLeft(remaining);
        };

        updateTime();

        const timer = setInterval(updateTime, 1000);

        return () => clearInterval(timer);

    }, [test, result]);

    // Chọn đáp án: cập nhật giao diện và tự lưu lên MongoDB.
    const handleSelectAnswer = (index) => {
        if (!test || timeLeft <= 0 || loading) return;
        const updated = [...answersRef.current];
        updated[currentIndex] = index;
        answersRef.current = updated;
        setAnswers(updated);
        queueProgressSave(test.test_id, updated, currentIndex);
    };

    // Chuyển câu và lưu vị trí hiện tại.
    const handleNext = () => {
        if (test && timeLeft > 0 && currentIndex < questions.length - 1) {
            const nextIndex = currentIndex + 1;
            setCurrentIndex(nextIndex);
            queueProgressSave(test.test_id, answersRef.current, nextIndex);
        }
    };

    // Quay lại câu trước và lưu vị trí hiện tại.
    const handlePrevious = () => {
        if (test && timeLeft > 0 && currentIndex > 0) {
            const previousIndex = currentIndex - 1;
            setCurrentIndex(previousIndex);
            queueProgressSave(test.test_id, answersRef.current, previousIndex);
        }
    };

    // Nộp bài kiểm tra
    const handleSubmit = async () => {

        if (answers.includes(null)) {

            setError("Bạn chưa trả lời hết các câu hỏi.");
            return;
        }

        try {

            setLoading(true);
            setError("");

            // Đợi mọi yêu cầu Auto Save trước đó hoàn tất trước khi nộp.
            await saveQueueRef.current;
            const data = await submitPlacementTest(
                test.test_id,
                answersRef.current,
                token
            );
            console.log("Placement result:", data);
            setResult(data);
            setSaveError("");

            if (user?.onboarded === false) {
                const level = data.recommended_level;

                if (["A1", "A2", "B1", "B2", "C1", "C2"].includes(level)) {
                    try {
                        const saved = JSON.parse(
                            sessionStorage.getItem("placement_preferences") || "{}"
                        );

                        const domains = Array.isArray(saved.domains)
                            ? saved.domains
                            : [];

                        await completeOnboarding({
                            learning_level: level,
                            interests: domains
                        });

                        sessionStorage.removeItem("placement_preferences");
                    } catch (profileError) {
                        setSaveError(
                            "Đã chấm điểm nhưng chưa lưu được hồ sơ học tập."
                        );
                    }
                } else {
                    setSaveError("Không xác định được trình độ học đề xuất.");
                }
            }
        } catch (err) {

            setError(err.message);

        } finally {

            setLoading(false);
        }
    };

    // Làm lại bài kiểm tra
    const handleReset = () => {

        setShowPreferences(false);
        answersRef.current = [];
        revisionRef.current = 0;
        saveQueueRef.current = Promise.resolve();
        setSaveStatus("");
        setSaveError("");
        setTest(null);
        setQuestions([]);
        setAnswers([]);
        setCurrentIndex(0);
        setTimeLeft(1200);
        setResult(null);
        setError("");
    };

    // Định dạng thời gian
    const formatTime = (seconds) => {

        const minutes = Math.floor(seconds / 60);
        const remaining = seconds % 60;

        return (
            String(minutes).padStart(2, "0") +
            ":" +
            String(remaining).padStart(2, "0")
        );
    };

    // Tính tiến độ làm bài
    const answeredCount = answers.filter(
        (answer) => answer !== null
    ).length;

    const progress = questions.length
        ? (answeredCount / questions.length) * 100
        : 0;



    // ==================== ĐANG KIỂM TRA BÀI CŨ ====================

    if (checkingActive) {
        return (
            <div className="placement-container">
                <div className="placement-card">
                    <p role="status">Đang kiểm tra bài làm chưa hoàn thành...</p>
                </div>
            </div>
        );
    }

    // ==================== TRANG KẾT QUẢ ====================

    if (showHistory) {
        return (
            <PlacementHistory
                token={token}
                onBack={() => setShowHistory(false)}
            />
        );
    }

    if (result) {
        return (
            <PlacementResult
                result={result}
                onRestart={handleReset}
            />
        );
    }

    // ==================== CHỌN LĨNH VỰC VÀ MỤC TIÊU ====================

    if (!test && showPreferences) {
        return (
            <div>
                <div style={{ maxWidth: "950px", margin: "16px auto", padding: "0 16px" }}>
                    <button
                        type="button"
                        className="placement-secondary"
                        disabled={loading}
                        onClick={() => {
                            setError("");
                            setShowPreferences(false);
                        }}
                    >
                        ← Trang bắt đầu
                    </button>
                    {loading && <p role="status">Đang tải câu hỏi...</p>}
                    {error && (
                        <div className="placement-error" role="alert">{error}</div>
                    )}
                </div>
                <fieldset disabled={loading} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
                    <PlacementPreferences
                        token={token}
                        onContinue={handleStart}
                    />
                </fieldset>
            </div>
        );
    }

    // ==================== TRANG BẮT ĐẦU ====================

    if (!test) {

        return (

            <div className="placement-container">

                <div className="placement-card">

                    <div className="placement-label">
                        SMARTVOCAB AI
                    </div>

                    <h1>Kiểm tra trình độ đầu vào</h1>

                    <p>
                        Khám phá trình độ từ vựng tiếng Anh
                        và tìm lộ trình học phù hợp với bạn.
                    </p>

                    <div className="placement-info">

                        <div>
                            <h2>30</h2>
                            <span>Câu hỏi</span>
                        </div>

                        <div>
                            <h2>20 phút</h2>
                            <span>Thời gian</span>
                        </div>

                        <div>
                            <h2>A1 - C2</h2>
                            <span>Trình độ</span>
                        </div>

                    </div>

                    {error && (
                        <div className="placement-error">
                            {error}
                        </div>
                    )}

                    <button
                        className="placement-primary"
                        onClick={() => {
                            setError("");
                            setShowPreferences(true);
                        }}
                        disabled={loading}
                    >
                        {loading
                            ? "Đang tải câu hỏi..."
                            : "Bắt đầu kiểm tra"}
                    </button>
                    <button
                        className="placement-secondary"
                        style={{ width: "100%", marginTop: "15px" }}
                        onClick={() => setShowHistory(true)}
                        disabled={loading}
                    >
                        Xem lịch sử kiểm tra
                    </button>

                </div>

            </div>

        );
    }

    // ==================== TRANG LÀM BÀI ====================

    const question = questions[currentIndex];

    if (!question) return null;

    return (

        <div className="placement-container">

            <div className="placement-card">

                <div className="placement-header">

                    <span>
                        Câu hỏi {currentIndex + 1}/{questions.length}
                    </span>

                    <span className="placement-timer">

                        {formatTime(timeLeft)}

                    </span>

                </div>

                <div className="placement-progress">

                    <div
                        className="placement-progress-fill"
                        style={{ width: `${progress}%` }}
                    />

                </div>

                <p>
                    Đã trả lời {answeredCount}/{questions.length}
                </p>

                <p role="status" style={{ fontSize: "13px", color: saveStatus === "error" ? "#dc2626" : "#6b7280" }}>
                    {saveStatus === "saving" && "Đang lưu tiến độ..."}
                    {saveStatus === "saved" && "✓ Đã lưu tiến độ"}
                    {saveStatus === "error" && "⚠ Chưa lưu được tiến độ"}
                </p>

                {saveError && (
                    <div className="placement-error" role="alert">
                        {saveError}
                        <button
                            type="button"
                            onClick={() => queueProgressSave(
                                test.test_id, answersRef.current, currentIndex
                            )}
                            disabled={loading || timeLeft <= 0}
                            style={{ display: "block", marginTop: "8px" }}
                        >
                            Thử lưu lại
                        </button>
                    </div>
                )}

                <h2>{question.question}</h2>

                <div className="placement-options">

                    {question.options.map((option, index) => (

                        <button
                            key={index}
                            className={
                                answers[currentIndex] === index
                                    ? "placement-option selected"
                                    : "placement-option"
                            }
                            disabled={loading || timeLeft <= 0}
                            onClick={() => handleSelectAnswer(index)}
                        >

                            <span>
                                {String.fromCharCode(65 + index)}.
                            </span>

                            {option}

                        </button>

                    ))}

                </div>

                {error && (
                    <div className="placement-error">
                        {error}
                    </div>
                )}

                {timeLeft <= 0 && (

                    <div className="placement-error">

                        <p>Đã hết thời gian làm bài.</p>

                        <button onClick={handleReset}>
                            Bắt đầu bài kiểm tra mới
                        </button>

                    </div>

                )}

                <div className="placement-actions">

                    <button
                        className="placement-secondary"
                        onClick={handlePrevious}
                        disabled={currentIndex === 0 || loading}
                    >
                        Câu trước
                    </button>

                    {currentIndex === questions.length - 1 ? (

                        <button
                            className="placement-primary"
                            onClick={handleSubmit}
                            disabled={loading || timeLeft <= 0}
                        >
                            {loading ? "Đang chấm điểm..." : "Nộp bài"}
                        </button>

                    ) : (

                        <button
                            className="placement-primary"
                            onClick={handleNext}
                            disabled={
                                answers[currentIndex] === null ||
                                loading ||
                                timeLeft <= 0
                            }
                        >
                            Câu tiếp theo
                        </button>

                    )}

                </div>

            </div>

        </div>

    );
}