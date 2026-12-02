# SmartVocab AI — UI/UX Redesign & Frontend Hardening Brief for Claude Code

> **Cách dùng (cho Phương):**
> 1. Giải nén `SmartVocab_UI_Reference.zip` vào thư mục `docs/ui-reference/` ở gốc repo (cùng cấp với code frontend/backend).
> 2. Chép file này vào gốc repo với tên `CLAUDE_CODE_UI_REDESIGN.md` (hoặc dán nội dung vào `CLAUDE.md`).
> 3. Mở Claude Code trong VS Code tại gốc repo và gõ: **"Read CLAUDE_CODE_UI_REDESIGN.md and execute it phase by phase. Start with Phase 0 and stop after each phase for my review."**
> 4. Sau mỗi phase: chạy app, xem lại, rồi bảo Claude Code làm phase tiếp theo.
> 5. Khi xong Phase 7, chạy script chụp màn hình để cập nhật ảnh thật vào UI_UX_Design.docx.

---

## 0. Your mission

You are working in the repository of **SmartVocab AI** (Capstone project C1SE.97, Duy Tan University, project period 16 Aug 2026 – 12 Dec 2026). The current web UI is functional but visually basic. Rebuild the **React client** so it looks and behaves like a graduation-grade product, matching the approved design in `docs/ui-reference/` and the specifications below, **without breaking existing behaviour, API contracts or the learning algorithms**.

Deliverables:
1. A coherent design system (tokens + reusable components) used by every page.
2. All screens SCR-01 … SCR-29 implemented to the spec (Section 6), with loading / empty / error states.
3. Correct learning feedback (NFR07), safe rendering (no XSS), idempotent answer submission, role-based routing.
4. Responsive layout (desktop → 375 px), WCAG 2.2 AA basics, keyboard support in exercises.
5. A screenshot script that exports every screen to `docs/screenshots/` for the UI/UX document.
6. `docs/ui-audit.md` (Phase 0) and `docs/ui-changelog.md` (what changed per phase).

---

## 1. Project facts you must respect

| Area | Fact (from Architecture Design v1.5 / Database Design v1.2) |
|---|---|
| Frontend | React 18, **JavaScript/JSX** (do not migrate to TypeScript), Vite, React Router, Axios. Production build served by Nginx; API proxied under `/api`. |
| Backend | Python 3.11, FastAPI, Pydantic v2, Motor (async MongoDB). Modular monolith. Two API containers (`api1`, `api2`) behind Nginx (Docker Compose). |
| Database | MongoDB Atlas. Collections: `users`, `vocabularies`, `domains`, `lessons`, `lesson_progress`, `user_word_states`, `fsrs_review_logs`, `exercise_items`, `answer_attempts`, `story_games`, `speaking_exercises`. |
| Auth | Email + password, bcrypt, JWT Bearer in `Authorization` header, roles `user` and `admin`, `token_version` revokes old tokens, `is_active=false` → HTTP 403. Google OAuth is **not** in Core/MVP. |
| Known endpoints | `POST /progress/study-answer` (practice answers), `GET /learning/due` (due queue), `POST /learning/review` (flashcard FSRS rating, `review_id` idempotency). Discover the rest in the client API modules (e.g. `src/services`, `src/api`, `placementApi.js`) and backend routers (`app/api/...`). |
| Domains | Exactly three: `general` (Tiếng Anh tổng quát), `technology` (Công nghệ thông tin), `business` (Tiếng Anh thương mại). |
| Skills | `meaning` (MCQ, 4 options), `spelling` (typing), `context` (cloze with options). One format = one skill. |
| Mastery (implemented) | correct +10, correct with hint +5, correct ≤ 4 s without hint +12, wrong −5, clamp 0–100. Mastered = all three ≥ 80. Learned = any > 0. |
| FSRS | `fsrs==6.3.2`, target retention 0.90, ratings 1 Again, 2 Hard, 3 Good, 4 Easy. |
| XP | +10 correct, +2 wrong; streak per calendar day (Asia/Ho_Chi_Minh). |
| Scope | Core/MVP = FR01–FR12. **Extended (Beta, outside MVP):** placement test (pending approval), AI story game, pronunciation practice. Keep them working but label them “Beta”. |

### Non‑negotiables
- **Do not change** Mastery/FSRS calculations, grading rules or database schemas unless a phase below explicitly says so and the change is behind a flag. These belong to the algorithm owner (Nguyễn Văn Phúc) and database owner (Trần Quốc Hoàng).
- **Do not rename or remove** existing API endpoints or response fields. If the UI needs a new field, add it in a backward-compatible way (Phase 5) and document it.
- **Do not commit secrets** (`.env`, keys). Do not hard-code API URLs; use `import.meta.env.VITE_API_BASE_URL` with `/api` default.
- All user-facing copy is **Vietnamese** (sentence case, plain verbs). Headwords, definitions and example sentences stay English.
- Work on a branch `feature/ui-redesign`. One commit per phase (or smaller), message prefix `ui:`. Run `npm run build` (and lint/tests if present) before each commit.
- If something in this brief conflicts with the real code, **stop and report** in `docs/ui-audit.md` instead of guessing.

---

## 2. Design reference (source of truth)

`docs/ui-reference/` contains static high-fidelity mockups:

```
docs/ui-reference/
  assets/app.css        ← all design tokens + component styles used by the mockups
  assets/icons.js       ← Lucide icon SVGs (use lucide-react in the app instead)
  assets/shell.js       ← mockup-only shell builder (do NOT import in the app)
  screens/NN_name.html  ← one file per screen (open in a browser)
  png/NN_name.png       ← rendered screenshots (1440 px wide, 1.5x)
```

Rules:
- Treat the PNG/HTML as the **visual target** (layout, spacing, hierarchy, copy). Re-implement as React components; do **not** copy the mockup HTML wholesale or ship `shell.js`.
- Port the CSS tokens from `assets/app.css` `:root` into `src/styles/tokens.css` exactly (Section 3). Component class names in the mockups (`.btn.primary`, `.pill`, `.skills`, `.opt`, `.feedback`) show the intended styling; you may use CSS Modules or plain CSS with BEM — pick **one** approach and apply it consistently. Do not add Tailwind or a UI kit (MUI/AntD); the design is custom.
- Mock data in the mockups is illustrative. The app must render **real API data**.

---

## 3. Design system

### 3.1 Tokens — create `src/styles/tokens.css`
```css
:root{
  --ink:#1B2430; --ink-2:#3A4656; --muted:#5D6B7A; --subtle:#667380;
  --paper:#F4F6F8; --surface:#FFFFFF; --sunken:#EEF1F4; --line:#E1E6EC; --line-2:#CBD3DC;
  --brand-800:#073F2F; --brand-700:#0A5C43; --brand:#0B6E4F; --brand-500:#2E8A6B; --brand-100:#D5EDE3; --brand-50:#ECF7F2;
  --marigold:#F2A900; --marigold-50:#FFF6DB; --marigold-700:#8A5F00;
  --meaning:#5B4BDB; --meaning-50:#EEECFC;
  --spelling:#C8711C; --spelling-50:#FCF1E6;
  --context:#0E8FA3; --context-50:#E3F4F6;
  --again:#C93C2C; --again-50:#FBEAE8; --hard:#B7791F; --hard-50:#FBF2E3;
  --good:#0B6E4F; --good-50:#ECF7F2; --easy:#2563EB; --easy-50:#E8EFFD;
  --danger:#C93C2C; --danger-text:#B0341F; --danger-50:#FBEAE8; --warning:#B7791F; --warning-50:#FBF2E3; --info:#2563EB; --info-50:#E8EFFD;
  --r-sm:6px; --r-md:10px; --r-lg:16px; --r-pill:999px;
  --shadow-pop:0 12px 32px -8px rgba(27,36,48,.22),0 2px 6px rgba(27,36,48,.08);
  --font-ui:"Fira Sans",system-ui,sans-serif; --font-display:"Lora",Georgia,serif;
  --sidebar:248px; --focus:0 0 0 3px #8CCBB2;
}
```
- Fonts: `npm i @fontsource/fira-sans @fontsource/lora` and import weights 400/500/600 (Fira) and 500/600 + italic 400 (Lora) in `main.jsx`. Both support Vietnamese; Fira Sans also renders IPA.
- Icons: `npm i lucide-react` (stroke 1.75, size 18). Every icon-only button needs `aria-label`.
- Concept (“living lexicon”): headwords in **Lora**, IPA in Fira Sans muted, part of speech in Lora italic, CEFR as dark badge. Everything else Fira Sans. Colour only carries meaning (skill, rating, status), never decoration.
- Radius hierarchy: 6 px buttons/inputs, 10 px cards, 16 px dialogs/flashcards, pill for badges. Cards use 1 px `--line` borders, **no shadows**; only overlays (menu, drawer, modal, toast) get `--shadow-pop`.
- Type scale: page title Lora 28/1.2 600; section title 16/1.3 600; body 14/1.5; small 12.5; display headword 46–54 px.
- Spacing: 4 px grid; page padding 32 px desktop, 16 px mobile; card padding 20 px.
- Contrast: body text ≥ 4.5:1; text on tinted pills uses the darker variant (e.g. `--danger-text`). Skill colours are for bars/dots (≥ 3:1), always paired with a label.

### 3.2 Components — create in `src/components/ui/` (and `src/components/learning/`)
Each component: one file, props documented in a JSDoc comment, all interactive states (hover, `:focus-visible` with `--focus`, disabled, loading).

| Component | Notes |
|---|---|
| `Button` | variants `primary`/`secondary`/`ghost`/`danger`/`dangerOutline`; sizes `sm` 32/`md` 40/`lg` 48; `loading` shows spinner and keeps width; `iconLeft/iconRight`. One primary per view. |
| `IconButton` | 38×38, requires `label` (aria-label). |
| `Input`, `PasswordInput`, `Select`, `Textarea`, `Checkbox`, `Radio`, `Switch`, `SegmentedControl` | Label above, help/error below (`aria-describedby`), error style `--danger`, read-only style `--sunken`. |
| `Pill` | tones `neutral/brand/ok/warn/bad/info/meaning/spelling/context/domain-general/domain-tech/domain-biz`; `CefrBadge`. |
| `Card`, `StatCard`, `PageHeader`, `Tabs`, `EmptyState`, `Skeleton`, `Callout` (info/ok/warn/bad), `Toast` (`aria-live="polite"`), `ConfirmDialog`, `Drawer` (focus trap, Esc closes), `Menu` | |
| `DataTable` | sticky header, row selection, sort, pagination (20/page), empty + loading rows, numbers right-aligned with `font-variant-numeric: tabular-nums`. |
| `ProgressRing`, `Meter`, `SegmentedProgress` | segmented progress = one segment per item (done/miss/current). |
| **`SkillStrip`** | Signature component: three rows Nghĩa / Chính tả / Ngữ cảnh with bar (0–100) + value. Order is always meaning, spelling, context. Variant `compact` = three mini vertical bars (`TriSkill`). |
| **`WordEntry`** | headword (Lora), IPA, POS (italic), CEFR, domain pills, status pill, Vietnamese meaning, optional `SkillStrip`. |
| **`OptionCard`** | key number 1–4, states default/selected/correct/wrong/removed (hint). Whole card clickable, min-height 64 px (54 mobile). |
| **`FeedbackBar`** | fixed bottom; `ok`/`bad`; shows verdict + XP, skill measured, score before→after, error type (if wrong), next review; primary “Tiếp tục”. `role="status"`. |
| **`RatingButtons`** | Lại / Khó / Tốt / Dễ with predicted intervals; keys 1–4. |
| `AppShell` | `Sidebar` (groups: Học tập, Theo dõi, Mở rộng) + `Topbar` (global search Ctrl+K, streak chip, XP chip, bell, avatar menu) ; `AdminShell` with admin nav + “Vai trò: Admin” pill; `BottomTabBar` < 768 px; `FocusLayout` for exercises/flashcards/placement (no sidebar). |

Add a hidden dev route `/__ui` (only in `import.meta.env.DEV`) rendering every component state, to check visually.

---

## 4. Phases

### Phase 0 — Audit (no code changes except docs)
1. Detect the frontend root (look for `vite.config.*`, `package.json` with `react`). Detect the backend root (`app/main.py` / FastAPI).
2. List: routes (React Router config), pages, API service modules + every endpoint used, auth/token storage, global styles/CSS approach, state management, test/lint setup, Docker/Nginx config for the web app.
3. Map every existing page to the screen IDs in Section 6 and mark: **exists / partial / missing**.
4. Search for XSS risks: `dangerouslySetInnerHTML`, `innerHTML`, rendering of user-provided strings inside HTML (BUG-004 / TC-SEC-05).
5. Check how the answer submission builds `attempt_id`, measures `response_time_ms`, sends `hint_used`, and what the response contains (needed for FeedbackBar).
6. Write `docs/ui-audit.md` with tables + a list of **blocking questions**. Stop for review.

### Phase 1 — Foundations
- Add deps: `@fontsource/fira-sans`, `@fontsource/lora`, `lucide-react`, `clsx`. (Optional, only if not present: `recharts` for charts; `dompurify` only if any HTML content must be rendered.)
- `src/styles/tokens.css`, `src/styles/base.css` (reset, body font, focus ring, `prefers-reduced-motion`), import once in `main.jsx`.
- `src/lib/api.js`: single Axios instance — baseURL from env, attaches `Authorization: Bearer`, on **401** → clear session + redirect to `/login?next=…`, on **403** with `is_active=false` message → show “Tài khoản đã bị khóa. Liên hệ quản trị viên.”, normalises errors to `{status, code, message}`.
- `src/auth/AuthProvider.jsx` + `useAuth()`: token, user, role, `onboarded`; “remember me” → localStorage else sessionStorage; logout clears everything.
- Route guards: `RequireAuth`, `RequireRole('admin')`, `RedirectIfAuthed`, onboarding redirect (learner with `onboarded=false` → `/onboarding`). Admin after login → `/admin`.
- Layouts: `AppShell`, `AdminShell`, `FocusLayout`, `PublicLayout`. Lazy-load route chunks (`React.lazy`) per area.
- Global `ErrorBoundary`, `ToastProvider`, 404 and 403 pages (see SCR states).
- Commit.

### Phase 2 — Component library
Build Section 3.2 components + `/__ui` showcase. Unit-test with Vitest + React Testing Library if test infra exists (otherwise add it): Button states, OptionCard keyboard selection, SkillStrip values, FeedbackBar content, RatingButtons keys. Commit.

### Phase 3 — Learner core screens (SCR-07 … SCR-21)
Implement in this order (highest demo value first): Dashboard → Exercise flow (SCR-11…16) → Review queue + Flashcards → Catalog + Word detail → Learning path → Progress → History → Profile. Follow Section 6 per screen. Commit per 2–3 screens.

### Phase 4 — Public, onboarding, admin, extended
Landing, Login, Register, Onboarding, Placement (Beta), Admin (SCR-22…27), Story & Speaking (Beta). Commit.

### Phase 5 — Backend touchpoints (minimal, backward-compatible, tested)
Only if Phase 0 shows they are missing; list each change in `docs/ui-changelog.md`:
1. **Answer response fields** for FeedbackBar: `correct_answer`, `skill`, `error_type`, `score_before`, `score_after`, `xp_gained`, `next_review_at` (current FSRS `due_at` of the word if not re-scheduled). Add fields; do not remove existing ones.
2. **FR08/FR09 (needs approval of the algorithm owner):** map each exercise outcome to an FSRS rating (Again = wrong/skip/timeout; Hard = correct with hint or > 15 s; Good = correct ≤ 15 s no hint; Easy = correct ≤ 4 s no hint) and schedule FSRS in the **same MongoDB transaction** as the attempt. Put it behind `AUTO_FSRS_FROM_EXERCISE` env flag, default **off**. Unit-test the mapping (12 combinations).
3. **Idempotency (BUG-001):** unique index on `answer_attempts.attempt_id` and `fsrs_review_logs.review_id`; repeated submission returns the stored result with 200.
4. **Admin user status (BUG-003):** endpoint to lock/unlock (`is_active`) and change role; increment `token_version`; login of locked users → 403.
5. Optional `audit_logs` collection for admin actions (FR12.7) — only with DB owner approval.
Never weaken validation or authorization while doing this.

### Phase 6 — Responsive, accessibility, performance
- Breakpoints: ≥1280 full; 1024–1279 icon-only sidebar; 768–1023 single-column grids; <768 `BottomTabBar` (Tổng quan, Lộ trình, Ôn tập, Từ vựng, Tiến độ), full-width bottom action bars in focus mode, tables scroll horizontally inside their card.
- Keyboard: exercises `1–4` select, `Enter` check/continue, `H` hint, `S` skip; flashcards `Space` flip, `1–4` rate; `Ctrl/Cmd+K` focuses search; Drawer/Modal trap focus, `Esc` closes.
- WCAG 2.2 AA: visible focus, labels for all inputs, `aria-live` for feedback/toasts, `role="alert"` for errors, targets ≥ 24 px (primary 44 px), no colour-only meaning, `prefers-reduced-motion`.
- Performance: route-level code splitting, fonts `font-display: swap`, no layout shift on feedback bar (reserve space), memoise long lists, debounce search 250 ms. Target Lighthouse (desktop): Performance ≥ 85, Accessibility ≥ 95, Best Practices ≥ 95.

### Phase 7 — Quality & evidence
- ESLint + Prettier pass; `npm run build` clean (no warnings about large chunks > 500 kB without reason).
- Playwright smoke tests (`e2e/`): J1 register→onboarding→first lesson; J2 dashboard→review session→feedback→summary; admin login→vocabulary editor; learner opening `/admin` gets 403 page.
- `scripts/screenshots.mjs` (Playwright): log in with seeded test accounts from env (`E2E_LEARNER_EMAIL/PASSWORD`, `E2E_ADMIN_EMAIL/PASSWORD`), visit every route of Section 6 at 1440×900 (and 375×812 for 3 mobile screens), save `docs/screenshots/SCR-xx_<name>.png`. Never log or commit credentials.
- Update `docs/ui-changelog.md` and fill the checklist in Section 8.

---

## 5. Behaviour rules (apply everywhere)

1. **NFR07 feedback:** after every answer the UI shows the correct answer, the skill measured, score change, and next review time. If the API does not provide `next_review_at`, show the word’s current due date from `user_word_states` with label “Ôn lại theo lịch hiện tại”. Never show “undefined”, “null” or empty boxes — hide fields without data.
2. **Answer submission:** generate `attempt_id = crypto.randomUUID()` when the item is shown; start a timer on display (`performance.now()`); disable “Kiểm tra” until an answer exists; on network/5xx error keep the answer on screen, show toast “Chưa lưu được câu trả lời. Không có thay đổi nào được ghi; câu trả lời vẫn còn trên màn hình.” with “Gửi lại” that **reuses the same attempt_id**.
3. **Hint:** one per item. Meaning/Context: remove one wrong option (strike-through, disabled). Spelling: reveal first letter + length. Send `hint_used=true`.
4. **Skip / timeout:** treated as incorrect by the server; UI just sends it.
5. **Spelling input:** `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"`; trim before sending; show diff of typed vs correct word in the wrong-answer feedback.
6. **Safe rendering (BUG-004):** never use `dangerouslySetInnerHTML` for user or AI content. Highlight target words in examples/stories by splitting strings into React nodes. If HTML is unavoidable, sanitise with DOMPurify.
7. **Errors:** messages say what happened and how to fix it, in Vietnamese, no apologies, no raw stack traces. Login failure is generic: “Email hoặc mật khẩu không đúng.”
8. **Empty states** invite the next action (e.g. empty review queue → “Không còn từ nào đến hạn” + next due time + “Học 10 từ mới”).
9. **Loading:** skeletons that match the final layout; spinners only inside buttons.
10. **Formatting:** numbers `vi-VN` (2.340 XP, 9,4 s), dates `dd/MM/yyyy`, relative time for “last active”.
11. **Beta features** (Placement, Truyện AI, Luyện phát âm) show a “Beta”/“Tính năng mở rộng · ngoài MVP” pill and never change Mastery/FSRS.

---

## 6. Screen specifications

Reference files are in `docs/ui-reference/screens/` and `png/`. “Data” lists what to fetch; discover exact endpoints in Phase 0.

| ID | Route | Mockup | Must contain |
|---|---|---|---|
| SCR-01 Landing | `/` | `01_landing` | Top nav (Đăng nhập, Tạo tài khoản miễn phí); hero headline + live `WordEntry` specimen with `SkillStrip` and retention curve (SVG); “Ba kỹ năng” section; 4-step “Một vòng học mỗi ngày”; 3 domain cards; footer (C1SE.97 · DTU). Logged-in users are redirected to dashboard/admin. |
| SCR-02 Login | `/login` | `02_login` | Split layout (brand panel `--brand-800` with dictionary entry “algorithm”); email, password + show/hide, “Ghi nhớ đăng nhập”, primary “Đăng nhập”, lockout info callout, link to register. Errors per Section 5.7. `?next=` support. |
| SCR-03 Register | `/register` | `03_register` | Tên hiển thị (3–30), Email, Mật khẩu (≥ 8, letters + digits) with 4-segment strength meter + text, Nhập lại, consent checkbox (required), “Tạo tài khoản”. Inline field errors (duplicate email message offers login). On success → `/onboarding`. |
| SCR-04 Onboarding | `/onboarding` | `04_onboarding` | 3-step stepper; multi-select domain cards (≥1); daily goal segmented 5/10/15/20 (default 10); level: placement test vs manual CEFR; “Để sau” applies defaults. Saves to user profile. |
| SCR-05 Placement test (Beta) | `/placement` | `05_placement_test` | FocusLayout; 20-segment progress + counter; autosave chip; cloze/MCQ item; “Tôi không biết”; “Tạm dừng và lưu”; “Câu tiếp theo”. Resume support (existing PlacementTest.jsx logic). |
| SCR-06 Placement result | `/placement/result` | `06_placement_result` | Per-domain CEFR card with A1–C2 scale; recommended first lesson; “Chọn cấp độ khác”; disclaimer callout; “Bắt đầu học bài đầu tiên”. |
| SCR-07 Dashboard | `/dashboard` | `07_dashboard` | Greeting + counts; primary “Ôn N từ đến hạn” (hidden if 0) and secondary “Học N từ mới”; Kế hoạch hôm nay (ProgressRing daily goal, due, new, estimated minutes, tip); Chuỗi ngày học (7-day strip, record, XP/level meter); Ba kỹ năng (3 averages, weakest labelled “Yếu nhất”, CTA practise weakest); Lịch ôn 7 ngày tới (bar chart from due dates); Theo lĩnh vực (progress per selected domain); Từ cần chú ý (skill < 40). |
| SCR-08 Learning path | `/learn` | `08_learning_path` | Domain tabs; CEFR level rows A1…C2 with lesson cards (15 words; states done/current/available/locked); right panel: session size 5/10/15, format “Tự động theo kỹ năng yếu nhất”, counts, “Bắt đầu phiên N từ”, words of lesson with `TriSkill`. |
| SCR-09 Catalog | `/vocabulary` | `09_catalog` | Filter panel (domain with counts, CEFR toggles, status: chưa học / đang học / đến hạn / thành thạo, “Xóa bộ lọc”); search (debounced, prefix+substring, headword + Vietnamese meaning) + sort; active filter chips + count; `WordEntry` list with `SkillStrip`; pagination 20/page; empty state with suggestion. Filters reflected in URL query. |
| SCR-10 Word detail | `/vocabulary/:id` | `10_word_detail` | Breadcrumb; entry card (CEFR, domains, headword, IPA, POS, audio if available, VN meaning, EN definition); examples with highlighted headword + VN translation; synonyms; provenance line + “Báo lỗi nội dung”; Mastery card (SkillStrip, status, weakest skill, mastered rule); FSRS card (next review, retrievability, stability, difficulty, reviews/lapses); “Luyện <weakest> từ này”; “Xem lịch sử trả lời”. Hide missing fields. |
| SCR-11 Exercise Meaning | `/learn/session/:id` | `11_ex_meaning` | FocusLayout header (exit with ConfirmDialog, session name, `SegmentedProgress`, counter, timer); type pills (skill, CEFR, domain); prompt word display + IPA + POS + audio; 4 `OptionCard`; hint, skip, “Kiểm tra”. |
| SCR-12 Exercise Spelling | same | `12_ex_spelling` | Prompt = VN meaning + EN definition + POS (+ audio); big input; hint status chip (“chữ đầu …, N chữ cái”, gain halved); one hint only. |
| SCR-13 Exercise Context | same | `13_ex_context` | Cloze sentence (blank shows selected option); 4 word options; hint removes one. |
| SCR-14 Feedback correct | state | `14_fb_correct` | Correct option highlighted, other dimmed; example card; `FeedbackBar ok`: “Chính xác · +10 XP”, skill, score before→after, time & hint, next review; “Tiếp tục” (Enter). |
| SCR-15 Feedback incorrect | state | `15_fb_incorrect` | Typed vs correct diff cards; explanation callout of error type (spelling vs meaning vs context) stating other skills unchanged; `FeedbackBar bad`. |
| SCR-16 Session summary | `/learn/session/:id/summary` | `16_session_summary` | Title + duration + streak; 4 StatCards; per-skill change row; per-word results table; “Về Tổng quan”, “Học N từ tiếp theo”, primary “Ôn lại N từ sai ngay”. |
| SCR-17 Review queue | `/review` | `17_review_queue` | Count + sort note; primary “Bắt đầu ôn ≤20 từ”; mode radio cards (bài tập theo kỹ năng yếu / thẻ ghi nhớ); retrievability distribution bar; table (word, domain, weakest skill, retrievability bar %, overdue, last review); next due time; empty state. Data: `GET /learning/due`. |
| SCR-18 Flashcards | `/review/flashcards` | `18_flashcard` | Card front → flip (Space) → back (meaning, definition, example); `RatingButtons` with predicted intervals (from API if available; otherwise hide intervals); `POST /learning/review` with `review_id = crypto.randomUUID()`; footer note “FSRS v6 · mức nhớ mục tiêu 90%”. |
| SCR-19 Progress | `/progress` | `19_progress` | Period segmented; 4 StatCards; skill trend line chart (3 series, legend, end labels); stacked bars by domain (mastered/learning/due); 6-month activity heatmap; per-word table with search. Charts must have an accessible text summary. |
| SCR-20 History | `/history` | `20_history` | Filters (date range, domain, skill, result) + count; table (time, word, format pill, answer, result pill, error type, response time, hints, XP); pagination; “Tải CSV” (client-side CSV of filtered rows if no endpoint). |
| SCR-21 Profile | `/profile` | `21_profile` | Left section nav; personal info (avatar ≤2 MB PNG/JPG, display name, read-only email); learning goals (domains, new/day, review limit, level); change password (current/new/confirm); danger zone “Yêu cầu xóa dữ liệu” with ConfirmDialog requiring typing the email; “Lưu thay đổi” → toast “Đã lưu thay đổi”. |
| SCR-22 Admin dashboard | `/admin` | `22_admin_dashboard` | Period segmented; KPIs (users, published words, pending review → link, answers today); activity chart; content quality list; audit log table (if available, else hide); system health (only if an endpoint exists — never fake numbers). |
| SCR-23 Users | `/admin/users` | `23_admin_users` | Search, role/status filters; DataTable with avatar, name, email, role, status, level, words studied, last active, created; row Menu: xem, đổi vai trò, khóa/mở khóa, xóa (ConfirmDialog). Cannot lock/demote self. |
| SCR-24 Vocabulary admin | `/admin/vocabulary` | `24_admin_vocab` | “Nhập từ tệp”, “Thêm từ”; filters (domain, level, status segments incl. “Chờ duyệt (N)”); bulk action bar; DataTable (word+POS+IPA, CEFR, domains, meaning, review_status pill, valid items x/3, updated). |
| SCR-25 Word editor | drawer on SCR-24 | `25_admin_vocab_edit` | Drawer 560 px: word, POS, CEFR, IPA, domains (multi), VN meaning, EN definition, example (must contain headword), generated item validation list (meaning/spelling/context, “Cần xem lại” when ambiguous); footer: Lưu trữ (archive, never hard-delete words with history), Lưu nháp, Duyệt và xuất bản. |
| SCR-26 Domains | `/admin/domains` | `26_admin_domains` | 3 cards (slug read-only, name_vi, name, description, order, active switch, counts); warning callout; save. No create/delete. |
| SCR-27 Import | `/admin/import` | `27_admin_import` | Stepper upload → validate → import; file summary (valid/invalid/duplicate counts + meter); validation report table with tabs + CSV download; “Nhập N dòng hợp lệ”. If backend import endpoint is missing, implement UI against a clearly marked TODO and report it — do not fake success. |
| SCR-28 Story (Beta) | `/story` | `28_story` | Topic/tone segmented; story with highlighted target words (React nodes, no HTML injection); EN/song ngữ toggle; AI disclosure callout; 3 questions; submit → explanations. |
| SCR-29 Speaking (Beta) | `/speaking` | `29_speaking` | Word list with scores; word + IPA + sample audio; record button (MediaRecorder, max 5 s, permission handling); score + phoneme chips + tip. |
| States | — | `31_states` | Empty review, no search results, login error/lockout, 403 page, save-failure toast. |
| Mobile | — | `30_mobile` | Dashboard, exercise, feedback at 375 px with BottomTabBar / bottom action bar. |

---

## 7. File structure (target; adapt to what exists)
```
src/
  main.jsx  App.jsx  routes.jsx
  styles/tokens.css base.css
  lib/api.js format.js keyboard.js
  auth/AuthProvider.jsx guards.jsx
  components/ui/*  components/layout/*  components/learning/* (SkillStrip, WordEntry, OptionCard, FeedbackBar, RatingButtons, SegmentedProgress)
  features/
    public/   (Landing, Login, Register)
    onboarding/ (Onboarding, Placement*)
    dashboard/  learn/ (LearningPath, Session, Summary)  review/ (Queue, Flashcards)
    vocabulary/ (Catalog, WordDetail)  progress/ (Progress, History)  profile/
    admin/ (AdminDashboard, Users, Vocabulary, WordEditorDrawer, Domains, Import)
    extended/ (Story, Speaking)
  services/ (one module per backend area; keep existing function names, wrap them if needed)
```
Keep existing service function names/exports so other code does not break; move only when safe and update imports.

---

## 8. Definition of Done

Global:
- [ ] `npm run build` passes; lint passes; unit + e2e smoke tests pass.
- [ ] No `dangerouslySetInnerHTML` with user/AI content; no secrets in repo; API base URL from env.
- [ ] All pages use tokens/components (no stray hex colours or inline font stacks).
- [ ] Works at 1440, 1024, 768, 375 px; keyboard path complete; focus visible; Lighthouse targets met.
- [ ] Learner cannot reach admin UI (403 page) and admin APIs return 403 for learners.
- [ ] Every screen has loading, empty and error states.
- [ ] `docs/ui-audit.md`, `docs/ui-changelog.md` and `docs/screenshots/*` updated.

Per screen (copy into `docs/ui-changelog.md` and tick):
- [ ] Route & guard correct  - [ ] All numbered fields of the spec present  - [ ] Real API data, no mock  - [ ] Hidden when no data  - [ ] States done  - [ ] Copy in Vietnamese per spec  - [ ] Keyboard & a11y  - [ ] Responsive  - [ ] Screenshot exported

Learning-specific:
- [ ] Feedback after every answer shows correct answer, skill, score change, next review (NFR07).
- [ ] Retry after network failure does not double-count (same `attempt_id`/`review_id`).
- [ ] Only the measured skill changes in the UI after an answer (matches backend).
- [ ] Due queue ordered by lowest retrievability; empty state shows next due time.

---

## 9. Reporting back
At the end of each phase, print: what changed (files), what is left, any API gaps, and screenshots paths. If you had to deviate from this brief, explain why in `docs/ui-changelog.md`.
