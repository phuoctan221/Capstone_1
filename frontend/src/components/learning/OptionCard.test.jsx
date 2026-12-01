import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OptionGroup } from "./OptionCard";

const OPTIONS = [
  { value: "a", label: "gỡ lỗi chương trình" },
  { value: "b", label: "triển khai phần mềm" },
  { value: "c", label: "sao lưu dữ liệu" },
  { value: "d", label: "viết lại mã" },
];

function Harness({ states, disabled, onChange }) {
  const [value, setValue] = useState(null);
  return (
    <OptionGroup
      label="Chọn nghĩa đúng"
      options={OPTIONS}
      value={value}
      states={states}
      disabled={disabled}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe("OptionGroup / OptionCard", () => {
  it("exposes a radiogroup with numbered options", () => {
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Chọn nghĩa đúng" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(4);
  });

  it("selects with a click", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("radio", { name: /triển khai phần mềm/ }));
    expect(screen.getByRole("radio", { name: /triển khai phần mềm/ })).toHaveAttribute("aria-checked", "true");
  });

  it("selects with number keys 1–4", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.keyDown(window, { key: "3", code: "Digit3" });
    expect(onChange).toHaveBeenLastCalledWith("c");
    expect(screen.getByRole("radio", { name: /sao lưu dữ liệu/ })).toHaveAttribute("aria-checked", "true");
  });

  it("moves with arrow keys", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("radio", { name: /gỡ lỗi/ }));
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: /triển khai/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: /triển khai/ })).toHaveFocus();
  });

  it("skips an option removed by the hint", () => {
    const onChange = vi.fn();
    render(<Harness states={{ b: "removed" }} onChange={onChange} />);
    fireEvent.keyDown(window, { key: "2", code: "Digit2" });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("radio", { name: /đã loại bởi gợi ý/ })).toHaveAttribute("aria-disabled", "true");
  });

  it("ignores input once locked after checking", () => {
    const onChange = vi.fn();
    render(<Harness disabled onChange={onChange} />);
    fireEvent.keyDown(window, { key: "1", code: "Digit1" });
    fireEvent.click(screen.getByRole("radio", { name: /gỡ lỗi/ }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("announces correct and wrong states to screen readers", () => {
    render(
      <OptionGroup
        label="Kết quả"
        options={OPTIONS}
        value="a"
        onChange={() => {}}
        disabled
        states={{ a: "wrong", b: "correct" }}
      />,
    );
    expect(
      screen.getByRole("radio", { name: /gỡ lỗi chương trình — lựa chọn của bạn, chưa đúng/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /triển khai phần mềm — đáp án đúng/ })).toBeInTheDocument();
  });
});
