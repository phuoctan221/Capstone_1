import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RatingButtons from "./RatingButtons";

describe("RatingButtons", () => {
  it("renders Lại / Khó / Tốt / Dễ in order", () => {
    render(<RatingButtons onRate={() => {}} />);
    const names = screen.getAllByRole("button").map((button) => button.querySelector("b").textContent);
    expect(names).toEqual(["Lại", "Khó", "Tốt", "Dễ"]);
  });

  it("rates with keys 1–4", () => {
    const onRate = vi.fn();
    render(<RatingButtons onRate={onRate} />);
    ["1", "2", "3", "4"].forEach((key) => fireEvent.keyDown(window, { key, code: `Digit${key}` }));
    expect(onRate.mock.calls.map((call) => call[0])).toEqual([1, 2, 3, 4]);
  });

  it("rates on click and shows predicted intervals when provided", async () => {
    const onRate = vi.fn();
    render(<RatingButtons onRate={onRate} intervals={{ 1: "10 phút", 3: "3 ngày" }} />);
    expect(screen.getByRole("button", { name: /Tốt/ })).toHaveTextContent("3 ngày");
    await userEvent.click(screen.getByRole("button", { name: /Lại/ }));
    expect(onRate).toHaveBeenCalledWith(1);
  });

  it("ignores keys while disabled", () => {
    const onRate = vi.fn();
    render(<RatingButtons onRate={onRate} disabled />);
    fireEvent.keyDown(window, { key: "3", code: "Digit3" });
    expect(onRate).not.toHaveBeenCalled();
  });

  it("does not steal digits typed into an input", () => {
    const onRate = vi.fn();
    render(
      <>
        <input aria-label="Ô nhập" />
        <RatingButtons onRate={onRate} />
      </>,
    );
    fireEvent.keyDown(screen.getByLabelText("Ô nhập"), { key: "2", code: "Digit2" });
    expect(onRate).not.toHaveBeenCalled();
  });
});
