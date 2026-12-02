import { expect } from "@playwright/test";

export const learner = {
  email: process.env.E2E_LEARNER_EMAIL,
  password: process.env.E2E_LEARNER_PASSWORD,
};
export const admin = {
  email: process.env.E2E_ADMIN_EMAIL,
  password: process.env.E2E_ADMIN_PASSWORD,
};

export function requireAccount(test, account, label) {
  test.skip(!account.email || !account.password, `Set E2E_${label}_EMAIL and E2E_${label}_PASSWORD to run this test.`);
}

/** Sign in through the real login form. */
export async function login(page, account, path = "/login") {
  await page.goto(path);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/**
 * Answer the current exercise (any skill) and wait for the feedback bar.
 * Meaning items pick option 1; typed items enter `typed`.
 */
export async function answerCurrent(page, typed = "test") {
  await page.waitForFunction(
    () =>
      document.querySelector("#answer") || document.querySelector('[role=radiogroup][aria-label="Các lựa chọn nghĩa"]'),
  );
  const isMeaning = await page.getByRole("radiogroup", { name: "Các lựa chọn nghĩa" }).isVisible();
  if (isMeaning) {
    await page.getByRole("radiogroup", { name: "Các lựa chọn nghĩa" }).getByRole("radio").first().click();
    await page.getByRole("button", { name: "Kiểm tra" }).click();
  } else {
    await page.locator("#answer").fill(typed);
    await page.keyboard.press("Enter");
  }
  const feedback = page.getByRole("status").filter({ hasText: /Chính xác|Chưa đúng/ });
  await expect(feedback).toBeVisible();
  return feedback;
}

/** Answer every remaining item of the open session and land on the summary. */
export async function finishSession(page) {
  for (let guard = 0; guard < 60; guard += 1) {
    if (/\/summary$/.test(page.url())) break;
    await answerCurrent(page);
    await page.getByRole("button", { name: /Tiếp tục|Xem kết quả/ }).click();
    await page.waitForTimeout(150);
  }
  await expect(page).toHaveURL(/\/summary$/);
  await expect(page.getByRole("heading", { name: /Hoàn thành phiên/ })).toBeVisible();
}
