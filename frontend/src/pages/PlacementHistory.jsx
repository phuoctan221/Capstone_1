import { useState, useEffect } from "react";
import { getPlacementHistory } from "../services/placementApi";

import "../styles/placement.css";

export default function PlacementHistory({ token, onBack }) {

    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Lấy lịch sử kiểm tra từ Backend
    useEffect(() => {

        let active = true;

        const fetchHistory = async () => {

            try {

                setLoading(true);
                setError("");

                const data = await getPlacementHistory(token);

                if (active) {
                    setHistory(data);
                }

            } catch (err) {

                if (active) {
                    setError(err.message);
                }

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        };

        fetchHistory();

        return () => {
            active = false;
        };

    }, [token]);


    // Định dạng ngày kiểm tra
    const formatDate = (date) => {

        return new Date(date).toLocaleString("vi-VN");
    };


    return (

        <div className="placement-container">

            <div className="placement-card placement-history-card">

                <div className="placement-label">
                    SMARTVOCAB AI
                </div>

                <h1>Lịch sử kiểm tra</h1>

                <p>
                    Theo dõi kết quả và sự tiến bộ của bạn.
                </p>

                {loading && (
                    <p>Đang tải lịch sử kiểm tra...</p>
                )}

                {error && (
                    <div className="placement-error">
                        {error}
                    </div>
                )}

                {!loading && !error && history.length === 0 && (
                    <p>Bạn chưa thực hiện bài kiểm tra nào.</p>
                )}

                {!loading && !error && history.length > 0 && (

                    <div className="placement-history-table">

                        <table>

                            <thead>

                                <tr>
                                    <th>STT</th>
                                    <th>Ngày kiểm tra</th>
                                    <th>Điểm số</th>
                                    <th>Chính xác</th>
                                    <th>Trình độ</th>
                                </tr>

                            </thead>

                            <tbody>

                                {history.map((item, index) => (

                                    <tr key={item._id}>

                                        <td>{index + 1}</td>

                                        <td>
                                            {formatDate(item.created_at)}
                                        </td>

                                        <td>
                                            {item.score}/{item.total_questions}
                                        </td>

                                        <td>
                                            {item.percentage}%
                                        </td>

                                        <td>

                                            <span className="placement-history-level">
                                                {item.estimated_level}
                                            </span>

                                        </td>

                                    </tr>

                                ))}

                            </tbody>

                        </table>

                    </div>

                )}

                <button
                    className="placement-primary"
                    onClick={onBack}
                >
                    Quay lại bài kiểm tra
                </button>

            </div>

        </div>

    );
}