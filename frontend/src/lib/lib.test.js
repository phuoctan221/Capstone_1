import { describe, expect, it } from "vitest";
import { formatDate, formatFuture, formatNumber, formatRelative, formatSeconds, initials } from "./format";
import { normalizeApiError } from "./errors";
import { homeFor, postLoginPath, safeNextPath } from "../auth/redirects";
import { clearSession, getToken, getUser, isRemembered, setSession } from "../auth/session";

describe("format (vi-VN)", () => {
  it("formats numbers and seconds", () => {
    expect(formatNumber(2340)).toBe("2.340");
    expect(formatSeconds(9400)).toBe("9,4 s");
    expect(formatNumber(undefined)).toBe("");
    expect(formatNumber("abc")).toBe("");
  });

  it("formats dates as dd/MM/yyyy", () => {
    expect(formatDate("2026-12-02T03:00:00Z")).toBe("02/12/2026");
    expect(formatDate(null)).toBe("");
  });

  it("formats relative and future time", () => {
    const now = new Date("2026-12-02T10:00:00Z");
    expect(formatRelative(new Date("2026-12-02T09:55:00Z"), now)).toBe("5 phút trước");
    expect(formatRelative(new Date("2026-12-01T09:00:00Z"), now)).toBe("hôm qua");
    expect(formatFuture(new Date("2026-12-02T10:10:00Z"), now)).toBe("trong 10 phút");
    expect(formatFuture(new Date("2026-12-05T10:00:00Z"), now)).toBe("trong 3 ngày");
    expect(formatFuture(new Date("2026-12-01T10:00:00Z"), now)).toBe("đã đến hạn");
  });

  it("builds initials", () => {
    expect(initials("Nguyễn Minh")).toBe("NM");
    expect(initials("")).toBe("?");
  });
});

describe("normalizeApiError", () => {
  const httpError = (status, detail) => ({ response: { status, data: { detail } } });

  it("translates known backend messages", () => {
    expect(normalizeApiError(httpError(401, "Incorrect email or password")).message).toBe(
      "Email hoặc mật khẩu không đúng.",
    );
    expect(normalizeApiError(httpError(403, "Account is locked"))).toMatchObject({ code: "account_locked" });
  });

  it("treats other 401s as an expired session", () => {
    expect(normalizeApiError(httpError(401, "Invalid token")).code).toBe("session_expired");
  });

  it("keeps unknown details and maps validation arrays", () => {
    expect(normalizeApiError(httpError(400, "Complete Unit 1 first")).message).toBe("Complete Unit 1 first");
    expect(normalizeApiError(httpError(422, [{ msg: "field required" }])).code).toBe("validation");
  });

  it("handles network errors and 5xx", () => {
    expect(normalizeApiError({ message: "Network Error" }).code).toBe("network");
    expect(normalizeApiError(httpError(502)).code).toBe("server_error");
  });
});

describe("redirects", () => {
  it("only accepts in-app next paths", () => {
    expect(safeNextPath("/progress?tab=x")).toBe("/progress?tab=x");
    expect(safeNextPath(encodeURIComponent("/review"))).toBe("/review");
    expect(safeNextPath("//evil.example")).toBeNull();
    expect(safeNextPath("https://evil.example")).toBeNull();
    expect(safeNextPath("/\\evil")).toBeNull();
    expect(safeNextPath("/login")).toBeNull();
  });

  it("routes users home by role and onboarding", () => {
    expect(homeFor({ role: "admin" })).toBe("/admin");
    expect(homeFor({ role: "user", onboarded: false })).toBe("/onboarding");
    expect(homeFor({ role: "user", onboarded: true })).toBe("/dashboard");
    expect(postLoginPath({ role: "user", onboarded: true }, "/admin/users")).toBe("/dashboard");
    expect(postLoginPath({ role: "admin" }, "/admin/users")).toBe("/admin/users");
  });
});

describe("session storage (remember me)", () => {
  it("uses localStorage when remembered and sessionStorage otherwise", () => {
    setSession("t1", { username: "a" }, { remember: true });
    expect(localStorage.getItem("token")).toBe("t1");
    expect(isRemembered()).toBe(true);

    setSession("t2", { username: "b" }, { remember: false });
    expect(localStorage.getItem("token")).toBeNull();
    expect(sessionStorage.getItem("token")).toBe("t2");
    expect(getToken()).toBe("t2");
    expect(getUser()).toEqual({ username: "b" });

    // Refreshing the user keeps the current storage.
    setSession("t3", { username: "c" });
    expect(sessionStorage.getItem("token")).toBe("t3");
  });

  it("clears everything on logout", () => {
    setSession("t", { username: "a" });
    sessionStorage.setItem("sv_learning_assistant_history", "[]");
    clearSession();
    expect(getToken()).toBeNull();
    expect(getUser()).toBeNull();
    expect(sessionStorage.getItem("sv_learning_assistant_history")).toBeNull();
  });
});
