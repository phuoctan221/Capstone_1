import { expect, test } from "@playwright/test";
import { admin, answerCurrent, finishSession, learner, login, requireAccount } from "./helpers";

test("guests are sent to login with ?next and the landing page is public", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Tạo tài khoản miễn phí" }).first()).toBeVisible();
  await page.goto("/progress");
  await expect(page).toHaveURL(/\/login\?next=%2Fprogress/);
});

test("J1: register → onboarding → first lesson with feedback", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Tên hiển thị").fill("Người thử nghiệm");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("matkhau2026");
  await page.getByLabel("Nhập lại mật khẩu").fill("matkhau2026");
  await page.getByLabel(/Tôi đồng ý/).check();
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();

  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: /Tiếng Anh tổng quát/ }).click();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByRole("button", { name: "Bắt đầu học" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.goto("/learn");
  await page.getByRole("button", { name: /Bắt đầu phiên/ }).click();
  await expect(page).toHaveURL(/\/learn\/session\//);
  const feedback = await answerCurrent(page);
  await expect(feedback).toContainText("Kỹ năng được đo");
  await expect(feedback).not.toContainText(/undefined|null|NaN/);
});

test("J2: dashboard → review session → feedback → summary", async ({ page }) => {
  requireAccount(test, learner, "LEARNER");
  await login(page, learner);
  await expect(page).toHaveURL(/\/dashboard$/);

  // Make sure there are due words: finish a short lesson session first.
  await page.goto("/learn");
  await page
    .getByRole("radiogroup", { name: "Số câu trong phiên" })
    .getByRole("radio", { name: "5", exact: true })
    .click();
  await page.getByRole("button", { name: /Bắt đầu phiên/ }).click();
  await finishSession(page);

  await page.goto("/dashboard");
  const reviewButton = page.getByRole("link", { name: /Ôn \d+ từ đến hạn/ });
  if (await reviewButton.isVisible()) await reviewButton.click();
  else await page.goto("/review");
  await expect(page.getByRole("heading", { name: "Ôn tập", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: /Bắt đầu ôn/ }).click();
  await expect(page).toHaveURL(/\/learn\/session\//);
  const feedback = await answerCurrent(page);
  await expect(feedback).toContainText(/Ôn lại/);
  await page.getByRole("button", { name: /Tiếp tục|Xem kết quả/ }).click();
  await finishSession(page);
});

test("admin: login → vocabulary editor", async ({ page }) => {
  requireAccount(test, admin, "ADMIN");
  await login(page, admin);
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/vocabulary");
  await page.getByRole("table").locator("tbody tr").first().locator("td").nth(1).click();
  const drawer = page.getByRole("dialog", { name: "Sửa từ vựng" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByLabel("Từ (tiếng Anh)")).not.toHaveValue("");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
});

test("learner opening /admin gets the 403 page", async ({ page }) => {
  requireAccount(test, learner, "LEARNER");
  await login(page, learner);
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "Trang này chỉ dành cho quản trị viên" })).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/users$/);
});
