import { useState } from "react";

const STORAGE_KEY = "sv-unlock-guide-hidden";

const STEPS = [
  { title: "Học và luyện từ", text: "Meaning, Spelling, Context giúp tăng điểm thành thạo (không tự mở unit)." },
  { title: "Quiz đạt từ 70%", text: "Đúng ít nhất 7/10 câu ở “Kiểm tra cuối bài” để hoàn thành unit và mở unit kế tiếp." },
  { title: "Assessment đạt từ 85%", text: "Đúng ít nhất 17/20 câu trong 20 phút. Làm khi xong hết unit, hoặc khi chọn “Học vượt”." },
];

function readHidden() {
  try { return localStorage.getItem(STORAGE_KEY) === "1"; } catch { return false; }
}

export default function UnlockGuide() {
  const [hidden, setHidden] = useState(readHidden);
  const toggle = () => {
    const next = !hidden;
    setHidden(next);
    try { localStorage.setItem(STORAGE_KEY, next ? "1" : "0"); } catch { /* storage unavailable */ }
  };

  return (
    <section className="sv-guide" aria-labelledby="sv-guide-title">
      <div className="sv-guide-head">
        <h2 id="sv-guide-title">Cách mở khóa unit và cấp độ</h2>
        <button type="button" aria-expanded={!hidden} onClick={toggle}>{hidden ? "Xem hướng dẫn" : "Ẩn"}</button>
      </div>
      {!hidden && (
        <ol className="sv-guide-steps">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span aria-hidden="true">{index + 1}</span>
              <div><strong>{step.title}</strong><small>{step.text}</small></div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
