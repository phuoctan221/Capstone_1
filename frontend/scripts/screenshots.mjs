#!/usr/bin/env node
/**
 * Export every screen of CLAUDE_CODE_UI_REDESIGN.md §6 to docs/screenshots/SCR-xx_<name>.png
 * using the real app + API (no mocks).
 *
 *   E2E_BASE_URL            app URL (default http://localhost:5173)
 *   E2E_LEARNER_EMAIL/PASSWORD, E2E_ADMIN_EMAIL/PASSWORD   seeded accounts (required)
 *   PW_CHANNEL              optional "msedge" | "chrome" (installed browser)
 *   SCREENSHOT_SIGNUP=1     also register a throw-away account to capture onboarding (SCR-04)
 *   SCREENSHOT_PLACEMENT=1  also start and submit a level test (SCR-05/06)
 *
 * Both opt-in flags write data: use them against a test database only.
 * Credentials are never printed.
 *
 *   npm run screenshots
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.E2E_BASE_URL || "http://localhost:5173";
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../docs/screenshots");
const learner = { email: process.env.E2E_LEARNER_EMAIL, password: process.env.E2E_LEARNER_PASSWORD };
const admin = { email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD };
if (!learner.email || !learner.password || !admin.email || !admin.password) {
  console.error("Set E2E_LEARNER_EMAIL/PASSWORD and E2E_ADMIN_EMAIL/PASSWORD.");
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });

const saved = [];
const failures = [];
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
});

async function newPage(viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "vi-VN",
    reducedMotion: "reduce",
  });
  return { context, page: await context.newPage() };
}

async function shoot(page, name, { full = true } = {}) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(400);
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: full });
  saved.push(path.basename(file));
  console.log("saved", path.basename(file));
}

async function step(label, fn) {
  try {
    await fn();
  } catch (error) {
    failures.push(`${label}: ${error.message.split("\n")[0]}`);
    console.warn("skipped", label, "-", error.message.split("\n")[0]);
  }
}

async function login(page, account) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

async function api(page, url) {
  return page.evaluate(async (target) => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    const response = await fetch(target, { headers: { Authorization: `Bearer ${token}` } });
    return response.json();
  }, url);
}

const questionReady = (page) =>
  page.waitForFunction(
    () =>
      document.querySelector("#answer") || document.querySelector('[role=radiogroup][aria-label="Các lựa chọn nghĩa"]'),
  );

async function answer(page, exercise, { correct }) {
  await questionReady(page);
  const vocab = await api(page, `/api/vocabulary/${exercise.vocabulary_id}`);
  if (exercise.skill === "meaning") {
    const options = page.getByRole("radiogroup", { name: "Các lựa chọn nghĩa" }).getByRole("radio");
    const count = await options.count();
    let target = 0;
    for (let i = 0; i < count; i += 1) {
      const isRight = (await options.nth(i).textContent()).includes(vocab.meaning);
      if (isRight === correct) {
        target = i;
        break;
      }
    }
    await options.nth(target).click();
    await page.getByRole("button", { name: "Kiểm tra" }).click();
  } else {
    const word = vocab.word || "";
    await page
      .locator("#answer")
      .fill(correct ? word : `${word.slice(0, -2)}${word.slice(-1)}${word.slice(-2, -1)}` || "sai");
    await page.keyboard.press("Enter");
  }
  await page
    .getByRole("status")
    .filter({ hasText: /Chính xác|Chưa đúng/ })
    .waitFor();
}

try {
  // ---------- Guest ----------
  await step("public", async () => {
    const { context, page } = await newPage();
    await page.goto(`${BASE}/`);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await shoot(page, "SCR-01_landing");
    await page.goto(`${BASE}/login`);
    await shoot(page, "SCR-02_login", { full: false });
    await page.getByLabel("Email").fill(learner.email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill("sai-mat-khau-1");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.getByText("Email hoặc mật khẩu không đúng.").waitFor();
    await shoot(page, "SCR-31_state_login_error", { full: false });
    await page.goto(`${BASE}/register`);
    await page.getByLabel("Tên hiển thị").fill("Nguyễn Minh");
    await page.getByLabel("Email").fill("minh@example.com");
    await page.getByLabel("Mật khẩu", { exact: true }).fill("TuVung2026!");
    await shoot(page, "SCR-03_register", { full: false });
    await page.goto(`${BASE}/khong-ton-tai`);
    await shoot(page, "SCR-31_state_404", { full: false });
    await context.close();
  });

  if (process.env.SCREENSHOT_SIGNUP === "1") {
    await step("onboarding", async () => {
      const { context, page } = await newPage();
      await page.goto(`${BASE}/register`);
      await page.getByLabel("Tên hiển thị").fill("Học viên mới");
      await page.getByLabel("Email").fill(`screenshot-${Date.now()}@example.test`);
      await page.getByLabel("Mật khẩu", { exact: true }).fill("matkhau2026");
      await page.getByLabel("Nhập lại mật khẩu").fill("matkhau2026");
      await page.getByLabel(/Tôi đồng ý/).check();
      await page.getByRole("button", { name: "Tạo tài khoản" }).click();
      await page.waitForURL(/\/onboarding$/);
      await page.getByRole("button", { name: /Công nghệ thông tin/ }).click();
      await shoot(page, "SCR-04_onboarding", { full: false });
      await context.close();
    });
  }

  // ---------- Learner ----------
  const { context, page } = await newPage();
  await login(page, learner);

  await step("dashboard", async () => {
    await page.goto(`${BASE}/dashboard`);
    await page.getByRole("heading", { name: "Kế hoạch hôm nay" }).waitFor();
    await shoot(page, "SCR-07_dashboard");
  });

  await step("learning path + session", async () => {
    await page.goto(`${BASE}/learn`);
    await page.getByRole("button", { name: /Bắt đầu phiên/ }).waitFor();
    await shoot(page, "SCR-08_learning_path");
    await page.getByLabel("Dạng bài").selectOption("all");
    const created = page.waitForResponse(
      (r) => r.url().endsWith("/api/learning/sessions") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: /Bắt đầu phiên/ }).click();
    const session = await (await created).json();
    await page.waitForURL(/\/learn\/session\//);
    const shotSkill = { meaning: "SCR-11_ex_meaning", spelling: "SCR-12_ex_spelling", context: "SCR-13_ex_context" };
    const taken = new Set();
    let correctShot = false;
    let wrongShot = false;
    for (const [index, exercise] of session.exercises.entries()) {
      await questionReady(page);
      if (!taken.has(exercise.skill)) {
        taken.add(exercise.skill);
        await shoot(page, shotSkill[exercise.skill], { full: false });
      }
      // 1st answer right (SCR-14), 2nd wrong (SCR-15), then alternate.
      await answer(page, exercise, { correct: index === 0 || (index > 1 && index % 2 === 0) });
      const text = await page
        .getByRole("status")
        .filter({ hasText: /Chính xác|Chưa đúng/ })
        .textContent();
      if (!correctShot && /Chính xác/.test(text)) {
        correctShot = true;
        await shoot(page, "SCR-14_fb_correct", { full: false });
      } else if (!wrongShot && /Chưa đúng/.test(text)) {
        wrongShot = true;
        await shoot(page, "SCR-15_fb_incorrect", { full: false });
      }
      await page.getByRole("button", { name: /Tiếp tục|Xem kết quả/ }).click();
    }
    await page.waitForURL(/\/summary$/);
    await page.getByRole("heading", { name: /Hoàn thành phiên/ }).waitFor();
    await shoot(page, "SCR-16_session_summary");
  });

  await step("review", async () => {
    await page.goto(`${BASE}/review`);
    await page.getByRole("heading", { name: "Ôn tập", level: 1 }).waitFor();
    await shoot(page, "SCR-17_review_queue");
    await page.goto(`${BASE}/review/flashcards`);
    const front = page.getByRole("button", { name: /Mặt trước/ });
    const hasCards = await front
      .waitFor({ timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    if (hasCards) {
      await page.keyboard.press("Space");
      await page.getByRole("group", { name: "Bạn nhớ từ này thế nào?" }).waitFor();
      await shoot(page, "SCR-18_flashcard", { full: false });
    } else {
      await shoot(page, "SCR-31_state_empty_review", { full: false });
    }
  });

  await step("catalog + word", async () => {
    await page.goto(`${BASE}/vocabulary`);
    await page.locator("article h3 a").first().waitFor();
    await shoot(page, "SCR-09_catalog");
    // Prefer a word the learner has started (due, then learning), else any word.
    for (const query of ["?status=due", "?status=learning", ""]) {
      await page.goto(`${BASE}/vocabulary${query}`);
      const link = page.locator("article h3 a").first();
      if (
        await link
          .waitFor({ timeout: 8000 })
          .then(() => true)
          .catch(() => false)
      ) {
        await link.click();
        break;
      }
    }
    await page.getByRole("heading", { name: "Mức thành thạo" }).waitFor();
    await shoot(page, "SCR-10_word_detail");
  });

  for (const [url, heading, name] of [
    ["/progress", "Tiến độ", "SCR-19_progress"],
    ["/history", "Lịch sử học", "SCR-20_history"],
    ["/profile", "Hồ sơ", "SCR-21_profile"],
    ["/story", "Truyện AI", "SCR-28_story"],
    ["/speaking", "Luyện phát âm", "SCR-29_speaking"],
  ]) {
    await step(name, async () => {
      await page.goto(`${BASE}${url}`);
      await page.getByRole("heading", { name: heading, level: 1 }).waitFor();
      await shoot(page, name);
    });
  }

  await step("403", async () => {
    await page.goto(`${BASE}/admin`);
    await page.getByRole("heading", { name: "Trang này chỉ dành cho quản trị viên" }).waitFor();
    await shoot(page, "SCR-31_state_403", { full: false });
  });

  if (process.env.SCREENSHOT_PLACEMENT === "1") {
    await step("placement", async () => {
      await page.goto(`${BASE}/placement`);
      await page.getByRole("button", { name: "Tôi không biết" }).waitFor();
      await shoot(page, "SCR-05_placement_test", { full: false });
      for (let i = 0; i < 40; i += 1) {
        if (await page.getByRole("button", { name: "Nộp bài" }).isVisible()) break;
        await page.getByRole("button", { name: "Tôi không biết" }).click();
      }
      await page.getByRole("button", { name: "Tôi không biết" }).click();
      await page.getByRole("button", { name: "Nộp bài" }).click();
      await page.getByRole("heading", { name: "Thang CEFR" }).waitFor();
      await shoot(page, "SCR-06_placement_result");
    });
  }
  await context.close();

  // ---------- Mobile (375 px) ----------
  await step("mobile", async () => {
    const mobile = await newPage({ width: 375, height: 812 });
    await login(mobile.page, learner);
    await mobile.page.goto(`${BASE}/dashboard`);
    await mobile.page.getByRole("heading", { name: "Kế hoạch hôm nay" }).waitFor();
    await shoot(mobile.page, "SCR-30_mobile_dashboard", { full: false });
    await mobile.page.goto(`${BASE}/learn`);
    const created = mobile.page.waitForResponse(
      (r) => r.url().endsWith("/api/learning/sessions") && r.request().method() === "POST",
    );
    await mobile.page.getByRole("button", { name: /Bắt đầu phiên/ }).click();
    const session = await (await created).json();
    await questionReady(mobile.page);
    await shoot(mobile.page, "SCR-30_mobile_exercise", { full: false });
    await answer(mobile.page, session.exercises[0], { correct: false });
    await shoot(mobile.page, "SCR-30_mobile_feedback", { full: false });
    await mobile.context.close();
  });

  // ---------- Admin ----------
  await step("admin", async () => {
    const adm = await newPage();
    await login(adm.page, admin);
    await adm.page.getByRole("heading", { name: "Hoạt động học" }).waitFor();
    await shoot(adm.page, "SCR-22_admin_dashboard");
    await adm.page.goto(`${BASE}/admin/users`);
    await adm.page.getByRole("table").locator("tbody tr").first().waitFor();
    await shoot(adm.page, "SCR-23_admin_users");
    await adm.page.goto(`${BASE}/admin/vocabulary`);
    await adm.page.getByRole("table").locator("tbody tr").first().waitFor();
    await shoot(adm.page, "SCR-24_admin_vocab");
    await adm.page.getByRole("table").locator("tbody tr").first().locator("td").nth(1).click();
    await adm.page.getByRole("dialog", { name: "Sửa từ vựng" }).waitFor();
    await shoot(adm.page, "SCR-25_admin_vocab_edit", { full: false });
    await adm.page.keyboard.press("Escape");
    await adm.page.goto(`${BASE}/admin/domains`);
    await adm.page.getByLabel("Tên tiếng Việt").first().waitFor();
    await shoot(adm.page, "SCR-26_admin_domains");
    await adm.page.goto(`${BASE}/admin/import`);
    await adm.page.locator('input[type="file"]').setInputFiles({
      name: "tu-vung-mau.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "word,meaning,domain,level,part_of_speech,example\n" +
          "throughput,thông lượng,technology,B2,noun,The throughput doubled.\n" +
          "badlevel,sai cấp độ,general,Z9,noun,\n" +
          "airport,sân bay,general,A1,noun,\n",
      ),
    });
    await adm.page.getByText(/dòng dữ liệu/).waitFor();
    await shoot(adm.page, "SCR-27_admin_import");
    await adm.context.close();
  });
} finally {
  await browser.close();
}

console.log(`\n${saved.length} screenshots in ${OUT}`);
if (failures.length) {
  console.log("Not captured:");
  failures.forEach((line) => console.log(" -", line));
  process.exitCode = 1;
}
