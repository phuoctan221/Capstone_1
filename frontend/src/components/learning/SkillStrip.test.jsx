import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import SkillStrip, { TriSkill } from "./SkillStrip";

describe("SkillStrip", () => {
  it("always lists Nghĩa, Chính tả, Ngữ cảnh in that order with their values", () => {
    render(<SkillStrip mastery={{ context: 61, meaning: 72, spelling: 48 }} />);
    const rows = within(screen.getByRole("list", { name: "Điểm ba kỹ năng" })).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Nghĩa72 trên 100",
      "Chính tả48 trên 100",
      "Ngữ cảnh61 trên 100",
    ]);
  });

  it("clamps to 0–100 and rounds", () => {
    render(<SkillStrip mastery={{ meaning: 120, spelling: -5, context: 33.6 }} />);
    const rows = screen.getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("100");
    expect(rows[1]).toHaveTextContent("0");
    expect(rows[2]).toHaveTextContent("34");
  });

  it("shows a dash instead of undefined for missing scores", () => {
    render(<SkillStrip mastery={{ meaning: 10 }} />);
    expect(screen.getAllByRole("listitem")[1]).toHaveTextContent("—");
    expect(document.body.textContent).not.toMatch(/undefined|null|NaN/);
  });

  it("TriSkill describes all three values", () => {
    render(<TriSkill mastery={{ meaning: 72, spelling: 22, context: 61 }} />);
    expect(screen.getByRole("img", { name: "Nghĩa 72, Chính tả 22, Ngữ cảnh 61" })).toBeInTheDocument();
  });
});
