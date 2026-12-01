# SmartVocab AI — UI Audit (Phase 0)

> Brief: `CLAUDE_CODE_UI_REDESIGN.md` · Ngày audit: 02/12/2026 · Nhánh đang đứng: `feature/level-test-and-last-active` (commit `7d7a60a`)
> Phase 0 chỉ đọc code và viết tài liệu. Code chưa bị sửa; thay đổi duy nhất là giải nén mockup vào `docs/ui-reference/` và thêm file này.

---

## 1. Tóm tắt

| Mục | Kết luận |
|---|---|
| Frontend root | `frontend/` — React 18.3 + Vite 6 + React Router 6.28 + Axios 1.7, **JSX** (không có TypeScript). |
| Backend root | `backend/app/main.py` — FastAPI, Motor, Pydantic v2; 12 router, 25 file test pytest trong `backend/tests/`. |
| Mức độ có sẵn | 29 màn hình: **6 có sẵn**, **17 có một phần**, **6 chưa có** (chi tiết ở §4). |
| XSS | **Không** có `dangerouslySetInnerHTML` / `innerHTML` / `eval` trong `frontend/src`. Truyện AI tô sáng từ bằng cách tách chuỗi thành React node → an toàn (BUG-004 đã ổn ở frontend). |
| Idempotency | Đã có ở backend: unique index `answer_attempts.attempt_id` và `fsrs_review_logs.review_id`; gửi lại trả về kết quả cũ. Phase 5.3 **gần như không cần làm**. |
| Khóa tài khoản (BUG-003) | Đã có `PUT /admin/users/{id}/status` + tăng `token_version` + chặn tự khóa / khóa admin cuối cùng; login người bị khóa → 403. Phase 5.4 **đã xong ở backend**. |
| Học theo phiên | Backend đã có `/learning/sessions` (tạo phiên, lấy câu hỏi do server sinh, nộp đáp án, kết thúc phiên) nhưng **frontend chưa dùng**; frontend đang tự tạo đáp án trắc nghiệm ở client rồi gọi API cũ `/progress/study-answer`. |
| Khoảng trống chính | Response chấm đáp án thiếu `score_before`, `next_review_at`; câu hỏi Ngữ cảnh ở backend là **gõ chữ**, không có 4 lựa chọn; gợi ý "loại một đáp án sai" cần backend hỗ trợ; chưa có endpoint nhập file, lưu trữ (archive) từ, trạng thái duyệt, yêu cầu xóa dữ liệu, khóa đăng nhập sau nhiều lần sai. |

---

## 2. Toolchain & hạ tầng

| Hạng mục | Hiện trạng |
|---|---|
| `package.json` scripts | `dev`, `build`, `preview`. **Không có** lint, Prettier, test runner. |
| Dependencies | `axios`, `react`, `react-dom`, `react-router-dom`. Dev: `@vitejs/plugin-react`, `vite`, `@types/react*`. Chưa có font package, icon, `clsx`. |
| `node_modules` | **Chưa cài** trong máy (Node 24.21 / npm 11.19 có sẵn). Chưa chạy được baseline `npm run build` → sẽ chạy ở đầu Phase 1. |
| Test frontend | `frontend/tests/*.cjs` (2 script kiểm thử thủ công cho speaking/story, không có runner). |
| Vite | Proxy `/api` → `http://localhost:8000` (bỏ tiền tố `/api`). `manualChunks`: vendor, axios. |
| API base URL | Hard-code `baseURL: "/api"` trong `src/services/api.js`. **Chưa** dùng `import.meta.env.VITE_API_BASE_URL`. |
| Docker | `docker-compose.yml`: `api1`, `api2`, `web` (Nginx, cổng `${WEB_PORT:-8080}`). `frontend/Dockerfile` build Node 20 → Nginx 1.27. |
| Nginx (`frontend/nginx.conf`) | `least_conn` 2 upstream; `^~ /api/` proxy (cả avatar `/api/uploads/...`); `index.html` no-store; asset 365 ngày immutable; SPA fallback; `client_max_body_size 5m`. Không cần sửa cho redesign. |
| Font/HTML | `index.html`: `theme-color #385be6`, preconnect Google Fonts. `LoginPage.css` `@import` font **Inter** từ Google Fonts; `index.css` dùng `"Segoe UI", system-ui`. |
| CSS | 1 file global `src/index.css` (**3 382 dòng**, ~382 mã màu hex cứng, tiền tố `sv-`) + 6 file CSS theo trang/component (`LoginPage.css`, `AdminPages.css`, `AdminDashboardPage.css`, `AdminLayout.css`, `ConfirmDialog.css`, `SpeakingPage.css`, `StoryGamePage.css`). Nhiều `style={{…}}` inline. Không có CSS Modules, Tailwind hay UI kit. |
| State | Không có Redux/Context. Phiên đăng nhập ở `localStorage` (`token`, `user`), đồng bộ qua event `auth-change` + `storage` trong hook `useAuth()`. Mỗi trang tự `useState` + `useEffect` fetch. |
| Code splitting | Không có — mọi trang import tĩnh trong `App.jsx`. |

---

## 3. Routes hiện tại (`frontend/src/App.jsx`)

| Route | Component | Guard |
|---|---|---|
| `/` | `RootRedirect` → `/login` hoặc trang chủ theo vai trò | — |
| `/login`, `/register`, `/forgot-password` | `LoginPage`, `RegisterPage`, `ForgotPasswordPage` | `PublicOnly` (đã đăng nhập → chuyển hướng) |
| `/onboarding/level`, `/onboarding/interests` | `OnboardingLevelPage`, `OnboardingInterestsPage` | `OnboardingRoute` (learner, `onboarded=false`) |
| `/dashboard` | `DashboardPage` | `UserLayout` (learner; admin → `/admin`; chưa onboarding → `/onboarding/level`) |
| `/learn` | `LearnPage` | UserLayout |
| `/lessons/:lessonId` (`?unit=`) | `LessonPage` | UserLayout |
| `/lessons/:lessonId/practice/:skill` | `PracticePage` | UserLayout |
| `/lessons/:lessonId/quiz` | `QuizPage` | UserLayout |
| `/assessments/:domain/:level` (`?skip=1&placement=1&domains=`) | `AssessmentPage` | UserLayout |
| `/flashcards` | `FlashcardPage` | UserLayout |
| `/vocabulary` | `VocabularyPage` | UserLayout |
| `/progress` | `ProgressPage` | UserLayout |
| `/profile` | `ProfilePage` | UserLayout |
| `/settings/learning` (+ redirect từ `/settings/onboarding`) | `OnboardingSettingsPage` | UserLayout |
| `/speaking` | `SpeakingPage` | UserLayout |
| `/games`, `/games/story` | `StoryGamePage` | UserLayout |
| `/admin` (+ `users`, `users/:id`, `vocabulary`, `domains`, `lessons`, `exercises`) | `AdminDashboardPage`, `AdminUsersPage`, `AdminUserDetailPage`, `AdminPage`, `AdminDomainsPage`, `AdminLessonsPage`, `AdminExercisesPage` | `AdminGuard` (không phải admin → **chuyển** sang `/dashboard`, không hiện trang 403) |
| `*` | `RootRedirect` | — (chưa có trang 404) |

Layout: `UserLayout` = `Navbar` + `<main>` + `ChatWidget` (trợ lý AI nổi). `AdminLayout` = sidebar admin riêng.

---

## 4. Ánh xạ màn hình SCR-01…29

Trạng thái: **Có** = đủ chức năng chính, chỉ cần đổi giao diện · **Một phần** = có trang nhưng thiếu trường/hành vi trong spec · **Chưa có**.

| ID | Route mục tiêu | Hiện tại | Trạng thái | Ghi chú / thiếu |
|---|---|---|---|---|
| SCR-01 Landing | `/` | `/` chuyển thẳng sang `/login` | **Chưa có** | Cần trang mới. |
| SCR-02 Login | `/login` | `LoginPage.jsx` (có thay đổi **chưa commit**: ẩn khối tài khoản demo bằng `{false && …}`) | Một phần | Thiếu "Ghi nhớ đăng nhập", `?next=`, thông báo lỗi chung "Email hoặc mật khẩu không đúng." (đang hiện `detail` của server). Backend **không có** cơ chế khóa sau nhiều lần sai → callout lockout trong mockup không có dữ liệu thật. |
| SCR-03 Register | `/register` | `RegisterPage.jsx` | Một phần | Thiếu nhập lại mật khẩu, thanh độ mạnh 4 đoạn, checkbox đồng ý, lỗi theo từng trường. Client & server đều cho mật khẩu ≥ 6 (spec: ≥ 8, chữ + số). Email trùng → 409 "Email already registered" (tiếng Anh). Thành công → `/onboarding/level`. |
| SCR-04 Onboarding | `/onboarding` | 2 trang `/onboarding/level` → `/onboarding/interests`, lưu qua `POST /auth/onboarding` | Một phần | Spec có 3 bước (lĩnh vực → mục tiêu ngày 5/10/15/20 → trình độ: placement hoặc chọn tay) + "Để sau". `POST /auth/onboarding` chỉ nhận `learning_level` + `interests`; mục tiêu ngày lưu bằng `PUT /auth/me` (`daily_goal` cho phép 5–100). |
| SCR-05 Placement (Beta) | `/placement` | `AssessmentPage` (`/assessments/:domain/:level`) — bài **thăng hạng** 20 câu, cần ≥ 85 %, có đồng hồ `expires_at` | Một phần / khác bản chất | Brief nhắc `PlacementTest.jsx` và `placementApi.js` — **hai file này không tồn tại**. Không có tự lưu, tạm dừng, "Tôi không biết". Xem câu hỏi Q3. |
| SCR-06 Placement result | `/placement/result` | Màn kết quả bên trong `AssessmentPage` | Một phần | Không có thang A1–C2 theo từng lĩnh vực, không có gợi ý bài học đầu. |
| SCR-07 Dashboard | `/dashboard` | `DashboardPage` + `DailyPlanCard` + `AIStudyCoachCard`; dữ liệu `GET /learning/dashboard` (progress, stats, lessons, daily) | Một phần | Có: chào, số từ đến hạn, XP/level/streak, kế hoạch ngày, tuần 7 ngày (`daily.week`). Thiếu: trung bình 3 kỹ năng (lấy được từ `GET /progress/mastery`), lịch ôn 7 ngày **tới** (chưa có API dự báo), "Từ cần chú ý" (kỹ năng < 40, chưa có API), kỷ lục streak. |
| SCR-08 Learning path | `/learn` | `LearnPage` (lọc lĩnh vực, thẻ bài theo CEFR, unit, khóa/mở, "Học vượt") + `LessonPage` | Một phần | Thiếu panel phải (cỡ phiên 5/10/15, định dạng "tự động theo kỹ năng yếu nhất", danh sách từ kèm `TriSkill`). Mô hình bài học thật là **lesson = lĩnh vực × CEFR, chia unit 15 từ** — mockup cần khớp theo. |
| SCR-09 Catalog | `/vocabulary` | `VocabularyPage` (tìm kiếm debounce 280 ms, lọc lĩnh vực + CEFR, 12 từ/trang) | Một phần | Thiếu lọc theo trạng thái cá nhân (chưa học/đang học/đến hạn/thành thạo), số đếm theo lĩnh vực, sắp xếp, URL query, `SkillStrip`. `GET /vocabulary` không trả mastery của người học. |
| SCR-10 Word detail | `/vocabulary/:id` | — | **Chưa có** | `GET /vocabulary/{id}` có (word, phonetic, part_of_speech, meaning, example, synonyms, antonyms, level, domain). **Chưa có** API trả mastery + FSRS (retrievability, stability, difficulty, lapses) của 1 từ cho người học; không có định nghĩa tiếng Anh, bản dịch câu ví dụ, audio, nguồn gốc. |
| SCR-11 Meaning | `/learn/session/:id` | `PracticePage` skill `meaning` | Một phần | Đáp án nhiễu do **client** tự lấy từ nghĩa các từ khác trong bài. Không có gợi ý, bỏ qua, phím 1–4, đồng hồ, `SegmentedProgress`. Backend `/learning/sessions` đã sinh sẵn 4 lựa chọn ở server. |
| SCR-12 Spelling | như trên | `PracticePage` skill `spelling` | Một phần | Gợi ý chỉ hiện chữ cái đầu (spec: chữ đầu + độ dài). Ô nhập thiếu `autocorrect/autocapitalize/spellcheck=off`. |
| SCR-13 Context | như trên | `PracticePage` skill `context` | Một phần | Hiện tại là **gõ từ** vào câu cloze, không phải 4 lựa chọn. Backend cũng sinh câu Context dạng gõ (`options: []`). Xem Q2. |
| SCR-14 Feedback đúng | trạng thái | Hộp phản hồi trong `PracticePage` | Một phần | Có: đúng/sai, đáp án đúng, +XP. Thiếu: kỹ năng được đo, điểm trước → sau, thời gian & gợi ý, lịch ôn tiếp theo, câu ví dụ. |
| SCR-15 Feedback sai | trạng thái | như trên | Một phần | Thiếu so sánh chữ đã gõ vs đáp án, giải thích loại lỗi. Backend có `error_type` (`meaning_error` / `spelling_error` / `context_error`). |
| SCR-16 Session summary | `/learn/session/:id/summary` | Màn "Hoàn thành" trong `PracticePage`; kết quả `QuizPage` | Một phần | Thiếu thời lượng, thay đổi theo từng kỹ năng, bảng kết quả từng từ, "Ôn lại N từ sai". `POST /learning/sessions/{id}/finish` có sẵn. |
| SCR-17 Review queue | `/review` | Không có trang riêng (thống kê nằm đầu `FlashcardPage`) | **Chưa có** | `GET /learning/due` trả về tối đa 100 thẻ, **sắp theo `due_at`** (spec: retrievability thấp nhất) — có thể sắp lại ở client. Response có `retrievability`, `fsrs.*`, `mastery`, `word`, `domain`, `level`. |
| SCR-18 Flashcards | `/review/flashcards` | `FlashcardPage` (`/flashcards`): lật thẻ / Recall / Cloze, phím Space + 1–4, `review_id = crypto.randomUUID()` | **Có** | Thiếu khoảng thời gian dự đoán trên nút (API không trả → ẩn theo spec). Có toast "gặp lại sau…" từ `fsrs.due_at`. |
| SCR-19 Progress | `/progress` | `ProgressPage` | Một phần | Có thẻ thống kê, trung bình 3 kỹ năng, 20 dòng lịch sử. Thiếu: biểu đồ xu hướng kỹ năng theo thời gian (**không có API chuỗi thời gian**), cột theo lĩnh vực (`GET /progress/summary` có `domains[]`), heatmap 6 tháng, bảng theo từ. |
| SCR-20 History | `/history` | Chỉ có bảng nhỏ trong `ProgressPage` | **Chưa có** | `GET /progress/history?limit≤200` **không có** chữ của từ, lĩnh vực, loại lỗi, thời gian trả lời, gợi ý, XP; không phân trang/lọc ở server. |
| SCR-21 Profile | `/profile` | `ProfilePage` (avatar, tên, đổi mật khẩu, tóm tắt trình độ) + `OnboardingSettingsPage` `/settings/learning` (trình độ, lĩnh vực, mục tiêu, bài thăng hạng) | Một phần | Thiếu vùng nguy hiểm "Yêu cầu xóa dữ liệu" — **không có endpoint**. Xem Q6. |
| SCR-22 Admin dashboard | `/admin` | `AdminDashboardPage` (`GET /admin/stats`) | **Có** | Thiếu: số câu trả lời hôm nay, biểu đồ hoạt động, "chờ duyệt", audit log — **không có API**. `services` (Gemini, pronunciation) chỉ là cấu hình, không phải health thật. |
| SCR-23 Users | `/admin/users` | `AdminUsersPage` + `AdminUserDetailPage` + `AdminUserEditModal` | **Có** | Đủ: tìm kiếm, lọc vai trò, đổi vai trò, khóa/mở, xóa, reset mật khẩu, last active, avatar. Thiếu: lọc theo trạng thái ở server, cột "số từ đã học". |
| SCR-24 Vocabulary admin | `/admin/vocabulary` | `AdminPage` + `VocabularyForm` + `VocabularyBatchForm` (AI sinh từ) | Một phần | Không có `review_status`, bulk action, "Nhập từ tệp". |
| SCR-25 Word editor | drawer | Form trong `AdminPage` | Một phần | Không phải drawer; không có danh sách kiểm tra 3 câu hỏi sinh ra; **xóa là xóa cứng** và xóa luôn `user_word_states` của mọi người học (spec: lưu trữ, không xóa cứng). Xem Q5. |
| SCR-26 Domains | `/admin/domains` | `AdminDomainsPage` (`PUT /admin/domains/{slug}`: name, name_vi, description, order, active) | **Có** | Khớp spec. |
| SCR-27 Import | `/admin/import` | — | **Chưa có** | **Không có endpoint** nhập file (chỉ có script offline trong `backend/scripts/`). Theo brief: làm UI với TODO, không giả lập thành công. |
| SCR-28 Story (Beta) | `/story` | `StoryGamePage` tại `/games/story` | **Có** | Render an toàn. Đổi route + thêm nhãn Beta. |
| SCR-29 Speaking (Beta) | `/speaking` | `SpeakingPage` (MediaRecorder, có giới hạn thời gian) | **Có** | Thêm nhãn Beta, chỉnh layout. |
| States | — | `PageState.jsx` (loading/error/empty), `ConfirmDialog` | Một phần | Thiếu trang 403, 404, toast lỗi lưu, skeleton. |
| Mobile | — | CSS có một số media query | Một phần | Không có `BottomTabBar`. |

**Trang hiện có nhưng không nằm trong spec** (đề xuất giữ, xem Q7): `ForgotPasswordPage` (OTP 3 bước, backend có thật), `LessonPage`, `QuizPage` (bài kiểm tra cuối unit ≥ 70 % để mở unit sau — gắn với logic mở khóa), `AdminLessonsPage`, `AdminExercisesPage`, `ChatWidget` + `AIStudyCoachCard` (trợ lý AI), `OnboardingSettingsPage`.

---

## 5. Service modules & endpoint đang dùng

Tất cả đi qua một instance Axios `src/services/api.js` (`baseURL: "/api"`).

| Module | Hàm → Endpoint |
|---|---|
| `authService.js` | `login` → `POST /auth/login` · `register` → `POST /auth/register` · `fetchMe`/`refreshUser` → `GET /auth/me` · `updateProfile` → `PUT /auth/me` · `uploadAvatar` → `POST /auth/me/avatar` · `completeOnboarding` → `POST /auth/onboarding` · `changePassword` → `PUT /auth/password` · `requestPasswordReset`/`verifyPasswordReset`/`confirmPasswordReset` → `POST /auth/password-reset/{request,verify,confirm}` |
| `learningService.js` | `fetchDueCards` → `GET /learning/due` · `reviewCard` → `POST /learning/review` · `fetchStats` → `GET /learning/stats` · `fetchDailyPlan` → `GET /learning/daily` · `fetchDashboard` → `GET /learning/dashboard` |
| `exerciseService.js` | `submitPracticeAnswer` → `POST /progress/study-answer` |
| `lessonService.js` | `fetchLessons` → `GET /lessons` · `fetchLesson` → `GET /lessons/{id}` · `fetchQuiz` → `GET /lessons/{id}/quiz` · `submitQuiz` → `POST /lessons/{id}/quiz/submit` · `fetchProgress` → `GET /progress` · `submitStudyAnswer` (cũ, **không dùng**, gửi `correct` từ client) · `analyzeMistake` → `POST /lessons/quiz/analyze-mistake` (**route không tồn tại** ở backend, hàm không được gọi) · `analyzeAllMistakes` → `POST /lessons/quiz/analyze-all-mistakes` · `createAssessment` → `POST /assessments` · `fetchAssessment` → `GET /assessments/attempts/{id}` · `submitAssessment` → `POST /assessments/attempts/{id}/submit` |
| `progressService.js` | `fetchMasterySummary` → `GET /progress/mastery` · `fetchProgressHistory` → `GET /progress/history` |
| `vocabularyService.js` | `GET/POST /vocabulary`, `GET/PUT/DELETE /vocabulary/{id}`, `POST /vocabulary/ai-generate`, `POST /vocabulary/ai-generate-batch` |
| `adminService.js` | `GET /admin/stats` · `GET /admin/users` · `GET/PUT/DELETE /admin/users/{id}` · `PUT /admin/users/{id}/role` · `PUT /admin/users/{id}/status` · `POST /admin/users/{id}/reset-password` · `GET /admin/domains` · `PUT /admin/domains/{slug}` · `POST /admin/domains/ensure` · `GET/POST /admin/lessons`, `PUT/DELETE /admin/lessons/{id}`, `GET /admin/lessons/{id}/words` · `GET/POST /admin/exercises`, `GET/PUT/DELETE /admin/exercises/{id}`, `POST /admin/exercises/regenerate` · `GET/POST /admin/vocabularies`, `PUT/DELETE /admin/vocabularies/{id}` |
| `chatService.js` | `POST /chat/messages` |
| Gọi trực tiếp trong trang | Story: `/games/story/{words,stories,demo,stories/{id},stories/{id}/answers}` · Speaking: `/speaking/{check-word,words,exercises,exercises/{id},exercises/{id}/items/{i}/score}` |

**Endpoint backend có sẵn nhưng frontend chưa dùng** (có ích cho redesign):
`POST /learning/sessions`, `GET /learning/sessions/{id}`, `GET /learning/sessions/{id}/exercises`, `POST /learning/sessions/{id}/answers`, `POST /learning/sessions/{id}/finish`, `GET /progress/summary` (có `domains[]`, `accuracy`), `GET /progress/assessment-status`, `GET /domains`, `GET /assessments/{domain}/{level}`.

---

## 6. Auth & lưu token

- Token JWT + object `user` lưu ở **`localStorage`** (không có "ghi nhớ đăng nhập"; luôn lưu lâu dài).
- Interceptor request gắn `Authorization: Bearer`. Interceptor response: **401** → xóa session, `window.location.href = "/login"` (không có `?next=`). **403** (tài khoản bị khóa, `detail: "Account is locked"`) → **chưa xử lý**, mỗi trang chỉ hiện lỗi chung.
- Lúc khởi động, `App` gọi `GET /auth/me`; lỗi → `clearSession()`.
- Backend: JWT chứa `ver` = `token_version`; đổi mật khẩu / reset / khóa sẽ tăng `token_version` → token cũ bị 401. `is_active=false` → 403 ở cả login lẫn mọi request.
- Vai trò: `user` / `admin` (`normalize_role`). Admin router dùng `dependencies=[Depends(require_admin)]` cho toàn bộ `/admin/*`; `POST/PUT/DELETE /vocabulary` và `ai-generate-batch` cũng `require_admin`. `POST /vocabulary/ai-generate` chỉ cần đăng nhập.
- Không có Google OAuth (đúng scope).

---

## 7. Kiểm tra XSS (BUG-004 / TC-SEC-05)

| Kiểm tra | Kết quả |
|---|---|
| `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval(` | **0 kết quả** trong `frontend/src`. |
| Tô sáng từ trong truyện AI (`StoryParagraph`, `StoryGamePage.jsx:16-24`) | Escape regex rồi `split` thành React node/`<button>` → **an toàn**. |
| Nội dung AI (chat, phân tích lỗi quiz, giải thích truyện) | Render như text trong JSX → React tự escape → an toàn. |
| Kết luận | Không cần `dompurify`. Giữ quy tắc "không dùng `dangerouslySetInnerHTML`" cho code mới. |

Phát hiện bảo mật ngoài phạm vi UI (ghi lại, **chưa sửa**):
- `backend/app/services/vocabulary_service.py:63-68` — `search` đưa thẳng vào `$regex` **không escape** (khác với `/admin/users` có `re.escape`). Người dùng đã đăng nhập có thể gửi regex nặng (ReDoS) hoặc ký tự đặc biệt làm lỗi truy vấn. Đề xuất sửa 1 dòng `re.escape(search)` ở Phase 5 (cần đồng ý của chủ DB).

---

## 8. Luồng nộp đáp án (cần cho FeedbackBar)

Hiện tại: `PracticePage.jsx` → `submitPracticeAnswer` → `POST /progress/study-answer`.

| Yêu cầu của brief (§5.2–5.4) | Hiện trạng | Đánh giá |
|---|---|---|
| `attempt_id = crypto.randomUUID()` **khi hiển thị câu** | Tạo **lúc bấm nộp** (`PracticePage.jsx:96`); khi lỗi mạng, payload giữ lại và nút "Thử gửi lại" dùng **cùng** `attempt_id` | Đúng về idempotency; cần dời thời điểm tạo ID. |
| Đồng hồ `performance.now()` từ lúc hiện câu | `Date.now()` từ lúc tải bài / sang câu tiếp | Đổi sang `performance.now()`. |
| Disable "Kiểm tra" khi chưa có đáp án | Meaning: bấm lựa chọn là **nộp ngay** (không có bước chọn → kiểm tra); Spelling/Context: nút disable khi trống | Cần thêm bước chọn + "Kiểm tra". |
| Gợi ý 1 lần, gửi `hint_used=true` | Chỉ Spelling/Context, hiện chữ cái đầu; Meaning không có gợi ý | Thiếu (xem Q4). |
| Bỏ qua / hết giờ | Không có | Thiếu. |
| Toast lỗi mạng với "Gửi lại" | Thông báo inline + nút gửi lại | Đổi sang Toast đúng câu chữ spec. |
| Trim spelling, `autocorrect/autocapitalize/spellcheck=off` | Có `trim`, có `autoComplete="off"`, **thiếu** 3 thuộc tính còn lại | Bổ sung. |

**Response hiện có** (`progress_service.process_answer`, giống nhau cho `/progress/study-answer` và `/learning/sessions/{id}/answers`):
`attempt_id, session_id, exercise_item_id, vocabulary_id, skill, is_correct, correct, correct_answer, submitted_answer, response_time_ms, hint_used, error_type, mastery{meaning,spelling,context}` (điểm **sau** khi chấm)`, xp_gained, xp, level, streak, answered_at`.

So với FeedbackBar (Phase 5.1):

| Trường cần | Có? | Ghi chú |
|---|---|---|
| `correct_answer` | ✅ | |
| `skill` | ✅ | |
| `error_type` | ✅ | `meaning_error` / `spelling_error` / `context_error` |
| `xp_gained` | ✅ | |
| `score_after` | ✅ (gián tiếp) | `mastery[skill]` |
| `score_before` | ❌ | Có thể suy ra ở client nếu biết điểm trước, nhưng không tin cậy → thêm trường ở backend. |
| `next_review_at` | ❌ | Câu trả lời bài tập **không** lập lịch FSRS (cố ý: "An answer attempt is deliberately not an FSRS review event"). Cần trả `fsrs.due_at` hiện tại của từ → UI ghi "Ôn lại theo lịch hiện tại". |

Lưu ý: khi gửi lại `attempt_id` cũ, `_attempt_result` trả về `result` đã lưu → các trường mới thêm sẽ chỉ có ở attempt mới; UI phải ẩn trường thiếu (đúng quy tắc §5.1).

Câu hỏi từ `/learning/sessions` (`serialize_question`): `exercise_item_id, vocabulary_id, skill, prompt, options, cloze, hint, level, domain` — **không có** `word`, `phonetic`, `part_of_speech`, `example`, định nghĩa EN → màn hình bài tập không hiển thị được headword/IPA/POS như mockup nếu không thêm trường (backward-compatible, Phase 5).

---

## 9. Đối chiếu "Project facts" trong brief với code thật

| Brief nói | Code thật | Ảnh hưởng |
|---|---|---|
| Mastery: +10 / +5 có gợi ý / +12 ≤ 4 s / −5, ngưỡng 80 | `mastery_service.py` + `config.py`: gain 10, hint ×0.5, fast +2 (≤ 4000 ms), penalty 5, threshold 80 | ✅ Khớp. |
| FSRS 6.3.2, retention 0.90 | `fsrs==6.3.2`, `Scheduler(enable_fuzzing=False)` (retention mặc định 0.9) | ✅ Khớp. |
| XP +10 / +2 | `XP_PER_CORRECT=10`, `XP_PER_WRONG=2`, thưởng bài +50 | ✅ Khớp. |
| Streak theo ngày **Asia/Ho_Chi_Minh** | `_new_streak` so sánh `now.date()` theo **UTC** (`progress_service.py:73-80`) | ⚠️ Lệch: học lúc 00:00–07:00 giờ VN tính vào ngày UTC hôm trước. Thuộc thuật toán → chỉ báo cáo, không sửa. |
| Hàng đợi ôn sắp theo retrievability thấp nhất | `get_due_cards` sắp theo `fsrs.due_at` tăng dần | ⚠️ Sắp lại ở client (≤ 100 thẻ) là đủ; không cần sửa backend. |
| Mật khẩu ≥ 8, chữ + số | Backend `min_length=6` (register, đổi mật khẩu, reset) | ⚠️ Client có thể kiểm tra chặt hơn; muốn ép ở server phải sửa model (Q8). |
| Kỹ năng `context` = cloze **có lựa chọn** | Backend sinh Context dạng **gõ chữ**; commit `7d7a60a` ghi "bỏ việc sử dụng Context câu hỏi vì ko phù hợp" (áp dụng cho bài thăng hạng) | ⚠️ Xem Q2. |
| Placement test: `PlacementTest.jsx`, `placementApi.js` | Không tồn tại; tương đương là `AssessmentPage` + `/assessments` | ⚠️ Xem Q3. |
| `review_id` idempotency | Có unique index + trả kết quả cũ | ✅ |
| `is_active=false` → 403, `token_version` | Có | ✅ |
| Lĩnh vực đúng 3 | `general`, `technology`, `business` (`VALID_INTERESTS` ở `/auth` còn chấp nhận `travel`, `science`, `academic`, `daily-life` — di sản cũ) | ℹ️ UI chỉ hiển thị 3 lĩnh vực. |
| Token mockup | `app.css :root` khớp brief, nhưng brief có thêm `--danger-text` và `--focus` | ℹ️ Dùng bộ token của brief (đầy đủ hơn). |

---

## 10. Thay đổi backend cần cho Phase 5 (đề xuất, chưa làm)

| # | Thay đổi | Cần thiết cho | Ai duyệt |
|---|---|---|---|
| 5.1a | Thêm `score_before`, `next_review_at` (= `fsrs.due_at` hiện tại) vào response chấm đáp án | SCR-14/15 (NFR07) | Phúc (thuật toán) — chỉ thêm trường, không đổi công thức |
| 5.1b | Thêm `word`, `phonetic`, `part_of_speech`, `example` vào `serialize_question` | SCR-11/12/13 | Phúc |
| 5.1c | Endpoint gợi ý "loại 1 đáp án sai" cho Meaning/Context (server biết đáp án; client không được biết) | §5.3 | Phúc |
| 5.1d | Context dạng 4 lựa chọn (thêm `options` cho item context) | SCR-13 | Phúc (Q2) |
| 5.2 | `AUTO_FSRS_FROM_EXERCISE` (mặc định **tắt**) | FR08/FR09 | Phúc |
| 5.3 | Idempotency | — | **Đã có**, chỉ cần thêm test nếu thiếu |
| 5.4 | Khóa/mở, đổi vai trò | — | **Đã có** |
| 5.5 | `audit_logs` | SCR-22 | Hoàng (DB) |
| mới | `GET /learning/words/{vocab_id}` (mastery + FSRS + retrievability + số lần ôn/lapses của 1 từ) | SCR-10 | Phúc |
| mới | Mở rộng `GET /progress/history`: chữ của từ, domain, error_type, response_time_ms, hint_used, xp; phân trang + lọc | SCR-20 | Hoàng |
| mới | Dự báo số từ đến hạn 7 ngày tới; danh sách "từ cần chú ý" | SCR-07, SCR-17 | Phúc |
| mới | Chuỗi thời gian điểm kỹ năng (từ `answer_attempts`) + heatmap | SCR-19 | Phúc / Hoàng |
| mới | Lọc catalog theo trạng thái cá nhân | SCR-09 | Hoàng |
| mới | `review_status` + lưu trữ (archive) từ thay cho xóa cứng | SCR-24/25 | Hoàng |
| mới | Endpoint nhập file từ vựng | SCR-27 | Hoàng |
| mới | Yêu cầu xóa dữ liệu (người học) | SCR-21 | Hoàng |
| mới | `re.escape` cho tìm kiếm từ vựng | Bảo mật | Hoàng |

---

## 11. Câu hỏi cần trả lời trước khi sang Phase 1 (blocking)

**Q1. Nhánh làm việc và thay đổi chưa commit.** Đang ở `feature/level-test-and-last-active` với 4 file sửa chưa commit (`LoginPage.jsx` ẩn khối tài khoản demo, `LoginPage.css`; `ConfirmDialog.css` và `deploy/mongo/init-replica.sh` chỉ thêm 1 dấu cách cuối dòng, sửa lúc 00:06 ngày 02/12). Tạo `feature/ui-redesign` từ nhánh hiện tại (giữ commit level-up `7d7a60a` chưa merge vào `main`) hay từ `main`? Các thay đổi chưa commit xử lý thế nào (commit trước / mang theo / bỏ)?

**Q2. Kỹ năng Ngữ cảnh.** Brief: cloze + 4 lựa chọn. Backend: cloze **gõ chữ**. Commit gần nhất ghi "bỏ Context vì không phù hợp" (cho bài thăng hạng). Chọn: (a) giữ dạng gõ chữ như backend (UI giống Spelling nhưng có câu), (b) thêm 4 lựa chọn ở backend sau khi Phúc duyệt, (c) tạm ẩn Context khỏi phiên học?

**Q3. Placement test (SCR-05/06).** Không có `PlacementTest.jsx`/`placementApi.js`. Dùng lại `AssessmentPage` (`/assessments`, 20 câu, 85 %, `placement=1`) làm "placement Beta" ở `/placement`, hay chỉ đổi giao diện `AssessmentPage` dưới route cũ và coi Placement là ngoài phạm vi lần này?

**Q4. Luồng bài tập: chuyển sang `/learning/sessions`?** Đề xuất: SCR-11…16 dùng API phiên có sẵn (server sinh câu hỏi + đáp án nhiễu, `finish` cho màn tổng kết, route `/learn/session/:id` khớp spec). Giữ `/progress/study-answer` cho tương thích. Gợi ý "loại một đáp án sai" cần endpoint mới (5.1c); trước khi có, dùng `hint` server trả về hay ẩn nút gợi ý cho Meaning?

**Q5. Xóa từ vựng.** Hiện xóa cứng và xóa luôn trạng thái học của mọi người học. Spec yêu cầu lưu trữ. Giữ nút xóa hiện tại (có ConfirmDialog) đến khi có `archived`/`review_status`, hay ẩn nút xóa ngay trong UI mới?

**Q6. Endpoint còn thiếu.** Với các màn cần endpoint chưa có (Import SCR-27, xóa dữ liệu SCR-21, audit log SCR-22, catalog lọc trạng thái, word detail mastery/FSRS, lịch sử chi tiết, biểu đồ xu hướng): theo brief sẽ **ẩn phần không có dữ liệu** và đánh dấu TODO. Có đồng ý thêm các endpoint đọc-chỉ (read-only, không đổi schema) ở Phase 5 không — ai duyệt (Phúc/Hoàng)?

**Q7. Trang ngoài spec.** Giữ và đổi giao diện theo design system: `ForgotPasswordPage`, `LessonPage` + `QuizPage` (quiz ≥ 70 % mở unit sau — gắn với logic mở khóa), `AdminLessonsPage`, `AdminExercisesPage`, `ChatWidget`/AI coach, `OnboardingSettingsPage` (gộp vào Profile §Mục tiêu học tập)? Đề xuất: giữ hết, chuyển cũ → mới bằng redirect (`/flashcards` → `/review/flashcards`, `/games/story` → `/story`, `/onboarding/level` → `/onboarding`).

**Q8. Chính sách mật khẩu.** Client áp ≥ 8 + chữ + số cho đăng ký/đổi mật khẩu; server vẫn ≥ 6 (tài khoản cũ không bị ảnh hưởng). Có muốn nâng ở server không?

**Q9. Khóa đăng nhập sau nhiều lần sai.** Mockup SCR-02 có callout lockout nhưng backend không có rate-limit đăng nhập. Bỏ callout, hay thêm cơ chế khóa (thay đổi backend + DB)?

**Q10. Cài dependency.** Phase 1–2 sẽ thêm: `@fontsource/fira-sans`, `@fontsource/lora`, `lucide-react`, `clsx`, `recharts` (biểu đồ SCR-07/19), dev: `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `eslint` + plugin React, `prettier`; Phase 7: `@playwright/test`. Đồng ý? Bỏ Google Fonts/Inter hiện tại.

---

## 12. Kế hoạch Phase 1 (sau khi có câu trả lời)

1. `npm ci` + baseline `npm run build`.
2. Thêm deps (Q10), `src/styles/tokens.css` (token brief), `base.css`.
3. `src/lib/api.js` (baseURL từ `VITE_API_BASE_URL`, 401 → `/login?next=`, 403 khóa → thông báo, chuẩn hóa lỗi). `services/api.js` re-export để không vỡ import cũ.
4. `AuthProvider` + `useAuth()` (giữ tương thích `getToken/getUser/setSession/clearSession`), "ghi nhớ đăng nhập" → `localStorage`/`sessionStorage`.
5. Guards: `RequireAuth`, `RequireRole`, `RedirectIfAuthed`, onboarding; trang 403/404; `ErrorBoundary`, `ToastProvider`; layouts `AppShell`/`AdminShell`/`FocusLayout`/`PublicLayout`; `React.lazy` theo khu vực.
6. Commit `ui: foundations`.
