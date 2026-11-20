import "../styles/placement.css";
import { useNavigate } from "react-router-dom";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];


const LEVEL_NAMES = {
    "Below A1": "Mới bắt đầu",
    A1: "Beginner - Sơ cấp",
    A2: "Elementary - Cơ bản",
    B1: "Intermediate - Trung cấp",
    B2: "Upper Intermediate - Trung cấp cao",
    C1: "Advanced - Nâng cao",
    C2: "Proficiency - Thành thạo"
};


const RECOMMENDATIONS = {
    "Below A1": "Bắt đầu với những từ vựng đơn giản ở cấp độ A1.",

    A1: "Học từ vựng cơ bản về gia đình, trường học và cuộc sống.",

    A2: "Mở rộng từ vựng về công việc, mua sắm và du lịch.",

    B1: "Phát triển từ vựng giao tiếp, giáo dục và công nghệ.",

    B2: "Nâng cao vốn từ chuyên ngành và giao tiếp học thuật.",

    C1: "Luyện tập từ vựng học thuật và các chủ đề phức tạp.",

    C2: "Củng cố từ vựng chuyên sâu, thành ngữ và sắc thái ngôn ngữ."
};



export default function PlacementResult({
    result,
    onRestart,
    onLearningPath
}) {

    const navigate = useNavigate();

    if (!result) return null;

    const level = result.estimated_level;

    const recommendedLevel =
    LEVELS.includes(result.recommended_level) ? result.recommended_level : LEVELS.includes(level) ? level: "A1";

    return (

        <div className="placement-container">

            <div className="placement-card">

                <div className="placement-label">
                    SMARTVOCAB AI
                </div>

                <div className="placement-result-icon">
                    🏆
                </div>

                <h1>Hoàn thành bài kiểm tra!</h1>

                <p>Trình độ từ vựng ước lượng của bạn</p>

                <div className="placement-level">
                    {level}
                </div>

                <p>{LEVEL_NAMES[level]}</p>


                {/* Tổng điểm kiểm tra */}

                <div className="placement-info">

                    <div>
                        <h2>
                            {result.score}/{result.total_questions}
                        </h2>
                        <span>Điểm số</span>
                    </div>

                    <div>
                        <h2>{result.percentage}%</h2>
                        <span>Chính xác</span>
                    </div>

                    <div>
                        <h2>{recommendedLevel}</h2>
                        <span>Cấp độ đề xuất</span>
                    </div>

                </div>


                {/* Kết quả theo từng cấp độ */}

                <div className="placement-breakdown">

                    <h2>Kết quả theo cấp độ</h2>

                    {LEVELS.map((item) => {

                        const data = result.level_scores?.[item];

                        const correct = data?.correct || 0;
                        const total = data?.total || 0;

                        const percentage = total
                            ? (correct / total) * 100
                            : 0;

                        return (

                            <div
                                className="placement-level-row"
                                key={item}
                            >

                                <span className="placement-level-name">
                                    {item}
                                </span>

                                <div className="placement-level-bar">

                                    <div
                                        className="placement-level-fill"
                                        style={{
                                            width: `${percentage}%`
                                        }}
                                    />

                                </div>

                                <span className="placement-level-score">
                                    {correct}/{total}
                                </span>

                            </div>

                        );
                    })}

                </div>


                {/* Đề xuất lộ trình học */}

                <div className="placement-recommendation">

                    <h2>🎯 Lộ trình học đề xuất</h2>

                    <p>
                        {RECOMMENDATIONS[level]}
                    </p>

                </div>


                {/* Các nút chức năng */}

                <div className="placement-result-actions">

                    {onLearningPath && (

                        <button
                            className="placement-primary"
                            onClick={() =>
                                onLearningPath(recommendedLevel)
                            }
                        >
                            Bắt đầu lộ trình {recommendedLevel}
                        </button>

                    )}

                    <div style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        marginBottom: "15px"
                    }}>
                        <button
                            type="button"
                            className="placement-primary"
                            onClick={() => navigate("/learn")}
                        >
                            Xem lộ trình học tập
                        </button>

                        <button
                            type="button"
                            className="placement-secondary"
                            onClick={() => navigate("/dashboard")}
                        >
                            Vào trang chủ
                        </button>
                    </div>

                    <button
                        className="placement-secondary"
                        onClick={onRestart}
                    >
                        Làm lại bài kiểm tra
                    </button>

                </div>

            </div>

        </div>

    );
}