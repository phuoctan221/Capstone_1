import { useEffect, useState } from "react";
import { getPlacementCatalog } from "../services/placementApi";

import "./PlacementPreferences.css";

export default function PlacementPreferences({
    token,
    onContinue
}) {

    // ==================== STATE ====================

    const [step, setStep] = useState(1);

    const [domains, setDomains] = useState([]);
    const [goals, setGoals] = useState([]);

    const [selectedDomains, setSelectedDomains] = useState([]);
    const [selectedGoals, setSelectedGoals] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");


    // ==================== LOAD CATALOG ====================

    useEffect(() => {

        let active = true;

        async function loadCatalog() {

            try {

                setLoading(true);
                setError("");

                const data = await getPlacementCatalog(token);

                if (active) {
                    setDomains(data.domains || []);
                    setGoals(data.goals || []);
                }

            } catch (err) {

                if (active) {
                    setError(err.message || "Không thể tải danh mục.");
                }

            } finally {

                if (active) {
                    setLoading(false);
                }

            }
        }

        loadCatalog();

        return () => {
            active = false;
        };

    }, [token]);


    // ==================== SELECT DOMAIN ====================

    function toggleDomain(id) {

        setSelectedDomains(previous =>
            previous.includes(id)
                ? previous.filter(item => item !== id)
                : [...previous, id]
        );
    }


    // ==================== SELECT GOAL ====================

    function toggleGoal(id) {

        setSelectedGoals(previous =>
            previous.includes(id)
                ? previous.filter(item => item !== id)
                : [...previous, id]
        );
    }


    // ==================== START PLACEMENT ====================

    function handleContinue() {

        if (!selectedDomains.length || !selectedGoals.length) {
            return;
        }

        onContinue({
            domains: selectedDomains,
            goals: selectedGoals
        });
    }


    // ==================== ICONS ====================

    const domainIcons = {
        general: "🌐",
        technology: "💻",
        business: "💼",
        accounting: "🧮",
        finance: "🏦",
        marketing: "📣",
        healthcare: "🩺",
        education: "🎓",
        tourism: "✈️",
        engineering: "⚙️",
        law: "⚖️",
        logistics: "🚚",
        architecture: "🏗️",
        design: "🎨",
        environment: "🌱",
        media: "🎬"
    };

    const goalIcons = {
        communication: "💬",
        travel: "✈️",
        work: "💼",
        study: "📚",
        exam: "🏆",
        study_abroad: "🌍",
        interview: "🤝",
        personal: "🎯"
    };


    // ==================== LOADING ====================

    if (loading) {

        return (
            <div className="pp-container">
                <div className="pp-card">
                    <h2>Đang tải danh mục...</h2>
                    <p>SmartVOCAB AI</p>
                </div>
            </div>
        );
    }


    // ==================== ERROR ====================

    if (error) {

        return (
            <div className="pp-container">
                <div className="pp-card">
                    <h2>Không thể tải dữ liệu</h2>
                    <p className="pp-error">{error}</p>

                    <button
                        className="pp-primary"
                        onClick={() => window.location.reload()}
                    >
                        Thử lại
                    </button>
                </div>
            </div>
        );
    }


    // ==================== MAIN INTERFACE ====================

    return (

        <div className="pp-container">

            <div className="pp-card">

                <div className="pp-header">
                    <span className="pp-brand">
                        SmartVOCAB AI
                    </span>

                    <p>
                        Cá nhân hóa trải nghiệm học tập
                    </p>
                </div>


                {/* PROGRESS */}

                <div className="pp-steps">

                    {["Lĩnh vực", "Mục tiêu", "Xác nhận"].map(
                        (label, index) => (

                            <div
                                key={label}
                                className={`pp-step ${
                                    step >= index + 1
                                        ? "active"
                                        : ""
                                }`}
                            >
                                <span>{index + 1}</span>
                                <p>{label}</p>
                            </div>
                        )
                    )}

                </div>

                <div className="pp-progress">

                    <div
                        className="pp-progress-fill"
                        style={{
                            width: `${step / 3 * 100}%`
                        }}
                    />

                </div>


                {/* STEP 1: DOMAINS */}

                {step === 1 && (

                    <>

                        <h1>
                            Bạn yêu thích lĩnh vực nào?
                        </h1>

                        <p className="pp-description">
                            Chọn một hoặc nhiều lĩnh vực
                            phù hợp với sở thích của bạn.
                        </p>

                        <div className="pp-domain-grid">

                            {domains.map(domain => (

                                <button
                                    type="button"
                                    key={domain.id}
                                    aria-pressed={
                                        selectedDomains.includes(domain.id)
                                    }
                                    className={`pp-option ${
                                        selectedDomains.includes(domain.id)
                                            ? "selected"
                                            : ""
                                    }`}
                                    onClick={() =>
                                        toggleDomain(domain.id)
                                    }
                                >

                                    <span className="pp-icon">
                                        {domainIcons[domain.id] || "📘"}
                                    </span>

                                    <strong>{domain.name}</strong>

                                    <small>{domain.name_en}</small>

                                    {selectedDomains.includes(domain.id) && (
                                        <span className="pp-check">
                                            ✓
                                        </span>
                                    )}

                                </button>

                            ))}

                        </div>

                        <p className="pp-counter">
                            Đã chọn {selectedDomains.length} lĩnh vực
                        </p>

                        <button
                            className="pp-primary"
                            disabled={!selectedDomains.length}
                            onClick={() => setStep(2)}
                        >
                            Tiếp tục →
                        </button>

                    </>

                )}


                {/* STEP 2: GOALS */}

                {step === 2 && (

                    <>

                        <h1>
                            Mục tiêu học tập của bạn là gì?
                        </h1>

                        <p className="pp-description">
                            Chọn mục tiêu để hệ thống cá nhân hóa
                            bài kiểm tra của bạn.
                        </p>

                        <div className="pp-goal-grid">

                            {goals.map(goal => (

                                <button
                                    type="button"
                                    key={goal.id}
                                    aria-pressed={
                                        selectedGoals.includes(goal.id)
                                    }
                                    className={`pp-option pp-goal ${
                                        selectedGoals.includes(goal.id)
                                            ? "selected"
                                            : ""
                                    }`}
                                    onClick={() =>
                                        toggleGoal(goal.id)
                                    }
                                >

                                    <span className="pp-icon">
                                        {goalIcons[goal.id] || "🎯"}
                                    </span>

                                    <div>
                                        <strong>{goal.name}</strong>
                                        <small>{goal.name_en}</small>
                                    </div>

                                    {selectedGoals.includes(goal.id) && (
                                        <span className="pp-check">
                                            ✓
                                        </span>
                                    )}

                                </button>

                            ))}

                        </div>

                        <p className="pp-counter">
                            Đã chọn {selectedGoals.length} mục tiêu
                        </p>

                        <div className="pp-actions">

                            <button
                                className="pp-secondary"
                                onClick={() => setStep(1)}
                            >
                                ← Quay lại
                            </button>

                            <button
                                className="pp-primary"
                                disabled={!selectedGoals.length}
                                onClick={() => setStep(3)}
                            >
                                Tiếp tục →
                            </button>

                        </div>

                    </>

                )}


                {/* STEP 3: CONFIRMATION */}

                {step === 3 && (

                    <>

                        <h1>
                            Sẵn sàng kiểm tra trình độ?
                        </h1>

                        <p className="pp-description">
                            Hệ thống sẽ lựa chọn câu hỏi dựa trên
                            lĩnh vực và mục tiêu của bạn.
                        </p>

                        <div className="pp-stats">

                            <div>
                                <strong>30</strong>
                                <span>Câu hỏi</span>
                            </div>

                            <div>
                                <strong>20</strong>
                                <span>Phút</span>
                            </div>

                            <div>
                                <strong>A1–C2</strong>
                                <span>Trình độ</span>
                            </div>

                        </div>

                        <div className="pp-summary">

                            <h3>Lĩnh vực yêu thích</h3>

                            <div className="pp-tags">

                                {domains
                                    .filter(item =>
                                        selectedDomains.includes(item.id)
                                    )
                                    .map(item => (
                                        <span key={item.id}>
                                            {item.name}
                                        </span>
                                    ))}

                            </div>

                            <h3>Mục tiêu học tập</h3>

                            <div className="pp-tags">

                                {goals
                                    .filter(item =>
                                        selectedGoals.includes(item.id)
                                    )
                                    .map(item => (
                                        <span key={item.id}>
                                            {item.name}
                                        </span>
                                    ))}

                            </div>

                        </div>

                        <p className="pp-notice">
                            Nếu chưa có đủ câu hỏi theo sở thích,
                            hệ thống sẽ bổ sung câu hỏi cùng trình độ.
                        </p>

                        <div className="pp-actions">

                            <button
                                className="pp-secondary"
                                onClick={() => setStep(2)}
                            >
                                ← Quay lại
                            </button>

                            <button
                                className="pp-primary"
                                onClick={handleContinue}
                            >
                                Bắt đầu kiểm tra →
                            </button>

                        </div>

                    </>

                )}

            </div>

        </div>

    );
}
