import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Button from "./Button";

describe("Button", () => {
  it("renders a button that fires onClick", async () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" onClick={onClick}>
        Lưu thay đổi
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is disabled and busy while loading, and keeps its label for width/accessibility", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Đăng nhập
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Đăng nhập" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("respects disabled", () => {
    render(<Button disabled>Kiểm tra</Button>);
    expect(screen.getByRole("button", { name: "Kiểm tra" })).toBeDisabled();
  });

  it("renders a router link when `to` is given", () => {
    render(
      <MemoryRouter>
        <Button to="/learn">Học 10 từ mới</Button>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Học 10 từ mới" })).toHaveAttribute("href", "/learn");
  });

  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Gợi ý</Button>);
    expect(screen.getByRole("button", { name: "Gợi ý" })).toHaveAttribute("type", "button");
  });
});
