import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import FeedbackBar from "./FeedbackBar";

describe("FeedbackBar (NFR07)", () => {
  it("shows verdict, XP, skill, score change, time and next review for a correct answer", () => {
    render(
      <FeedbackBar
        onContinue={() => {}}
        result={{
          correct: true,
          skill: "meaning",
          xpGained: 10,
          scoreBefore: 60,
          scoreAfter: 72,
          responseTimeMs: 3200,
          hintUsed: false,
          nextReviewAt: new Date(Date.now() + 3 * 86400000).toISOString(),
        }}
      />,
    );
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Chính xác · +10 XP");
    expect(status).toHaveTextContent("Kỹ năng được đo:Nghĩa");
    expect(status).toHaveTextContent("Điểm Nghĩa:60 → 72");
    expect(status).toHaveTextContent("3,2 s · không dùng gợi ý");
    expect(status).toHaveTextContent("Ôn lại: trong 3 ngày");
  });

  it("shows the correct answer and error type when wrong", () => {
    render(
      <FeedbackBar
        onContinue={() => {}}
        result={{
          correct: false,
          skill: "spelling",
          xpGained: 2,
          errorType: "spelling_error",
          correctAnswer: "latency",
          scoreBefore: 27,
          scoreAfter: 22,
        }}
      />,
    );
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Chưa đúng · +2 XP");
    expect(status).toHaveTextContent("Đáp án: latency");
    expect(status).toHaveTextContent("Loại lỗi:Lỗi chính tả");
    expect(status).toHaveTextContent("Điểm Chính tả:27 → 22");
  });

  it("labels an unchanged schedule as the current one", () => {
    render(
      <FeedbackBar
        onContinue={() => {}}
        result={{
          correct: true,
          skill: "context",
          nextReviewAt: new Date(Date.now() + 86400000 * 2).toISOString(),
          nextReviewScheduled: false,
        }}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Ôn lại theo lịch hiện tại:");
  });

  it("hides fields without data — never prints undefined/null", () => {
    render(<FeedbackBar onContinue={() => {}} result={{ correct: true, skill: "meaning" }} />);
    const text = screen.getByRole("status").textContent;
    expect(text).not.toMatch(/undefined|null|NaN/);
    expect(text).not.toMatch(/Ôn lại/);
    expect(text).not.toMatch(/XP/);
  });

  it("continues with Enter and focuses the continue button", () => {
    const onContinue = vi.fn();
    render(<FeedbackBar onContinue={onContinue} result={{ correct: true, skill: "meaning" }} />);
    expect(screen.getByRole("button", { name: "Tiếp tục" })).toHaveFocus();
    fireEvent.keyDown(document.body, { key: "Enter", code: "Enter" });
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
