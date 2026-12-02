# SmartVocab AI — UI changelog

Nhật ký thay đổi giao diện theo `CLAUDE_CODE_UI_REDESIGN.md`.
Nhánh: `feature/ui-redesign` (tách từ `feature/level-test-and-last-active` @ `7d7a60a`). Chưa push.

| Commit | Nội dung |
|---|---|
| `42415c3` | Phase 0 — audit + mockup tham chiếu |
| `68842c9` | Phase 1 — nền tảng (token, API, auth, guard, layout) |
| `41f6509` | Phase 2 — thư viện component, `/__ui`, Vitest, ESLint, Prettier |
| `9210264`, `28e7218` | Phase 5 — backend bổ sung (làm trước Phase 3, xem §Thứ tự) |
| `395e9f3` | Phase 3 — màn hình học viên SCR-07…21 |
| `4690f9a` | Phase 4 — công khai, onboarding, placement (Beta), admin, nhãn Beta |
| (commit cuối) | Phase 6–7 — a11y/perf, e2e Playwright, script ảnh chụp, tài liệu |

**Thứ tự:** Phase 5 (backend) làm ngay sau Phase 2 vì Phase 3 cần các trường API mới. Mọi thay đổi backend đều *bổ sung* (thêm trường/endpoint/tham số), không đổi công thức Mastery/FSRS, không đổi schema, không xóa endpoint.

---

## Quyết định cho các câu hỏi Phase 0 ("theo đề xuất")

| # | Quyết định |
|---|---|
| Q1 | Nhánh từ nhánh hiện tại. 4 file đang sửa dở của bạn (`pages/LoginPage.jsx`, `pages/LoginPage.css`, `components/ConfirmDialog.css`, `deploy/mongo/init-replica.sh`) **không bị đụng và không được commit**. |
| Q2 | Kỹ năng Ngữ cảnh giữ dạng **gõ từ** như backend (không thêm 4 lựa chọn — cần chủ thuật toán duyệt). Lệch brief SCR-13. |
| Q3 | Placement = bài kiểm tra cấp độ có sẵn (20 câu, ≥ 85%), giao diện mới ở `/assessments/:domain/:level`, lối vào `/placement`. Ghi nhãn Beta. |
| Q4 | Bài tập chuyển sang API phiên (`/learning/sessions`). Gợi ý "loại 1 đáp án sai" qua endpoint mới (5.1c). |
| Q5 | Chưa có lưu trữ/`review_status` → giữ xóa cứng nhưng bắt **gõ lại từ** để xác nhận + cảnh báo mất tiến độ học viên. |
| Q6 | Thêm các endpoint **chỉ đọc** cần cho UI (§Phase 5). Không thêm gì cần đổi schema. |
| Q7 | Giữ `ForgotPassword` (làm lại giao diện), `QuizPage`, admin `Lessons`/`Exercises`/`UserDetail` (giao diện cũ trong khung mới). URL cũ được chuyển hướng. |
| Q8 | Client yêu cầu ≥ 8 ký tự, có chữ và số; server giữ ≥ 6 (tài khoản cũ không bị ảnh hưởng). |
| Q9 | Không có khóa đăng nhập ở backend → **bỏ** callout "khóa sau 5 lần sai" của mockup. |
| Q10 | Đã cài: fontsource, lucide-react, clsx, vitest, testing-library, eslint, prettier, @playwright/test. **Không** dùng recharts — biểu đồ tự vẽ bằng SVG/HTML (nhẹ hơn). |

---

## Phase 1 — Nền tảng

- Token (`styles/tokens.css`, đúng bộ §3.1 + vài token phụ), `styles/base.css`, font tự host (Fira Sans, Lora, có subset tiếng Việt).
- `lib/api.js`: Axios duy nhất, `VITE_API_BASE_URL` (mặc định `/api`), 401 → xóa phiên, guard đưa về `/login?next=…`; 403 "khóa" → toast "Tài khoản đã bị khóa. Liên hệ quản trị viên."; lỗi chuẩn hóa `{status, code, message}` tiếng Việt (`lib/errors.js`).
- `AuthProvider` + `useAuth()`, ghi nhớ đăng nhập (localStorage/sessionStorage), guard `RequireAuth`/`RequireRole`/`RequireOnboarded`/`RedirectIfAuthed`, trang 403/404, `ErrorBoundary` (nhận diện lỗi tải chunk sau deploy), `ToastProvider`.
- Layout: `AppShell` (sidebar 3 nhóm, topbar Ctrl+K, chip chuỗi/XP, chuông nhắc học, menu tài khoản, BottomTabBar < 768 px), `AdminShell` (lazy), `FocusLayout`, `PublicLayout`. Mọi trang `React.lazy`.
- CSS Modules cho code mới (cô lập với 3 382 dòng `index.css` cũ).

## Phase 2 — Thư viện component

- `components/ui/`: Button, IconButton, Input/PasswordInput, Select, Textarea, Checkbox, RadioGroup, Switch, SegmentedControl, Pill/CefrBadge, Avatar, Card/StatCard, PageHeader, Tabs, Callout, EmptyState, Skeleton, Toast, Modal, ConfirmDialog (gõ để xác nhận), Drawer (focus trap, Esc), Menu, DataTable (header dính, chọn dòng, sắp xếp, 20/trang), Pagination, ProgressRing, Meter, SegmentedProgress, ErrorCallout.
- `components/learning/`: SkillStrip + TriSkill, WordEntry, DomainPill, OptionCard + OptionGroup (1–4, mũi tên, Enter), FeedbackBar (NFR07), RatingButtons (1–4), FocusHeader, SpeakButton (Web Speech), HighlightedText (tô sáng không dùng HTML).
- `components/charts/`: BarChart, LineChart, StackedBars, Heatmap, ChartFrame (mô tả cho trình đọc màn hình + "Xem dạng bảng"). Bảng màu đã chạy công cụ kiểm tra màu (mù màu, độ tương phản).
- `/__ui` (chỉ ở dev) hiển thị mọi trạng thái.

## Phase 5 — Backend bổ sung (đã test)

| Thay đổi | Mục đích |
|---|---|
| Kết quả chấm thêm `score_before`, `score_after`, `next_review_at`, `next_review_scheduled`, `fsrs_rating` | FeedbackBar (NFR07) |
| Câu hỏi phiên thêm `word`/`phonetic` (chỉ câu Nghĩa), `meaning` (Chính tả/Ngữ cảnh), `part_of_speech` — không lộ đáp án | SCR-11…13 |
| `POST /learning/sessions/{id}/hint` (Nghĩa: loại 1 đáp án sai; Chính tả/Ngữ cảnh: chữ đầu + độ dài). Câu đã xin gợi ý luôn chấm `hint_used=true` | §5.3 |
| `POST /learning/sessions` nhận `vocabulary_ids` (mỗi từ một câu, kỹ năng yếu nhất) hoặc `exercise_item_ids` (làm lại câu sai); phiên ôn không hoàn thành bài | SCR-16/17, J2 |
| Cờ `AUTO_FSRS_FROM_EXERCISE` (mặc định **TẮT**) + `rating_from_exercise` (12 tổ hợp có test), lập lịch trong cùng transaction, idempotent | FR08/FR09 — **cần chủ thuật toán duyệt trước khi bật** |
| `GET /learning/words/{id}`, `/learning/forecast`, `/learning/attention`; `/learning/due` thêm `intervals` (dự đoán theo mức 1–4), `weakest_skill` | SCR-07, 10, 17, 18 |
| `GET /progress/timeline`; `/progress/history` thêm từ, loại lỗi, thời gian, gợi ý, XP, `exercise_item_id` + lọc/phân trang (`type=answer`, `session_id`, …) | SCR-16, 19, 20 |
| `/progress` thêm `level_floor_xp`, `next_level_xp`; `/auth/me` thêm `level` | Thanh cấp độ, chip XP |
| `GET /vocabulary`: lọc `status` cá nhân, `sort`, `with_state`, `with_facets`; tìm kiếm **khớp nguyên văn** (`re.escape` — sửa lỗ hổng regex/ReDoS trong audit) | SCR-09 |
| `GET /lessons/{id}?with_state=true` | SCR-08 |
| Admin: `GET /admin/activity`, users `words_studied` + lọc `status`, vocabularies `exercise_skills` + `sort`, `POST /admin/vocabularies/lookup` (chỉ đọc) | SCR-22…27 |

Idempotency (5.3) và khóa tài khoản (5.4) **đã có sẵn** ở backend — chỉ thêm test. `audit_logs` (5.5) **không làm** (cần chủ DB duyệt) → bảng nhật ký ở SCR-22 bị ẩn.

Test: `backend/tests/test_ui_support.py` (14 test). Toàn bộ suite: **166 đạt, 1 lỗi có từ trước** (`test_daily::test_due_word_appears_in_plan` — test tự chèn trạng thái `mastery: {}`, `review_count: 0`, bị `STUDIED_FILTER` hiện tại loại; test lỗi thời so với code, không liên quan UI).

## Phase 3 — Màn hình học viên

Dashboard, Lộ trình, Phiên học (Nghĩa/Chính tả/Ngữ cảnh, gợi ý, bỏ qua, phản hồi, tổng kết), Hàng đợi ôn, Thẻ ghi nhớ, Kho từ, Chi tiết từ, Tiến độ, Lịch sử (CSV), Hồ sơ — đều dùng dữ liệu API thật, có skeleton/empty/error.

- `attempt_id` tạo khi câu hiện ra (`lib/id.js` — có dự phòng khi trang mở qua `http://IP` vì `crypto.randomUUID` chỉ có ở https/localhost); lỗi mạng/5xx → toast "Chưa lưu được câu trả lời…" + "Gửi lại" **cùng `attempt_id`**; flashcard tương tự với `review_id`.
- Ô gõ: `autocomplete/autocorrect/autocapitalize=off`, `spellcheck=false`, trim; so sánh chữ gõ và đáp án khi sai.
- Hàng đợi ôn sắp theo **khả năng nhớ thấp nhất** (sắp ở client).

## Phase 4 — Công khai, onboarding, admin, Beta

Landing, Đăng nhập (`?next=`, ghi nhớ, lỗi chung), Đăng ký (thước đo độ mạnh, đồng ý), Quên mật khẩu, Onboarding 3 bước, Kiểm tra trình độ (Beta, tự lưu trên thiết bị, đếm ngược, thang CEFR), Admin: tổng quan, người dùng, kho từ + drawer sửa, lĩnh vực, nhập CSV. Truyện AI và Luyện phát âm: tiêu đề mới + nhãn "Beta · Tính năng mở rộng · ngoài MVP" + lưu ý không đổi Mastery/FSRS.

## Phase 6 — Responsive, a11y, hiệu năng

- Breakpoint: sidebar đầy đủ ≥ 1280, thanh biểu tượng 768–1279, BottomTabBar < 768; bảng cuộn ngang trong thẻ; thanh hành động/phản hồi toàn chiều rộng trong chế độ tập trung.
- Bàn phím: 1–4, Enter, H, S (bài tập); Space, 1–4 (thẻ); Ctrl/⌘+K; Esc + focus trap ở Modal/Drawer/Menu; phím tắt trang bị chặn khi hộp thoại mở.
- `RouteAnnouncer` đọc tên trang mới cho trình đọc màn hình; liên kết "Bỏ qua điều hướng"; nhãn cho mọi input; `role="alert"` cho lỗi; `prefers-reduced-motion`.
- Lighthouse (desktop, bản build production): **Landing 99 / 100 / 96**, **Đăng nhập 99 / 96 / 96** (Performance / Accessibility / Best Practices). Sau đó đã sửa 2 điểm trừ còn lại (logo trong vùng `aria-hidden`, thiếu favicon).
- JS tải lần đầu **234 kB → 68 kB**; không có cảnh báo chunk > 500 kB.

## Phase 7 — Chất lượng & bằng chứng

- `npm run lint` (toàn project): **0 lỗi**, 1 cảnh báo trong `pages/SpeakingPage.jsx` cũ. `pages/LoginPage.jsx` (không còn dùng, có thay đổi chưa commit của bạn) nằm trong danh sách bỏ qua.
- `npm run format:check`: đạt (code mới). `npm test`: **41 test đạt**. `npm run build`: sạch.
- `npm run e2e` (Playwright, `e2e/smoke.spec.js`): **5/5 đạt** trên backend thật — khách bị chuyển `/login?next`, J1 đăng ký → onboarding → bài đầu có phản hồi, J2 tổng quan → phiên ôn → phản hồi → tổng kết, admin → drawer sửa từ, học viên vào `/admin` thấy 403.
- `npm run screenshots` → `docs/screenshots/SCR-xx_<tên>.png` (35 ảnh, dữ liệu thật từ DB thử nghiệm đã seed bằng `scripts/seed_mvp.py`).

### Cách chạy

```bash
# Backend tests (DB thử nghiệm; KHÔNG chạy vào Atlas dùng chung)
cd backend
MONGO_URI="mongodb://localhost:27018/?directConnection=true" MONGO_DB_NAME=capstone1_mvp_test python -m pytest -q tests

# Frontend
cd frontend
npm test && npm run lint && npm run format:check && npm run build

# E2E + ảnh chụp (app + API đang chạy, tài khoản seed trong biến môi trường)
E2E_BASE_URL=http://localhost:5173 E2E_LEARNER_EMAIL=... E2E_LEARNER_PASSWORD=... \
E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... PW_CHANNEL=msedge npm run e2e
# thêm SCREENSHOT_SIGNUP=1 SCREENSHOT_PLACEMENT=1 để chụp SCR-04/05/06 (ghi dữ liệu — chỉ dùng DB thử nghiệm)
npm run screenshots
```

---

## Lệch khỏi brief và việc còn tồn đọng

| Hạng mục | Tình trạng |
|---|---|
| SCR-13 Ngữ cảnh 4 lựa chọn | Giữ gõ từ (Q2). |
| Bật `AUTO_FSRS_FROM_EXERCISE` | Đã code + test, **đang tắt** chờ chủ thuật toán. Khi tắt, phản hồi ghi "Ôn lại theo lịch hiện tại". |
| Streak theo giờ VN | Backend tính theo ngày UTC (audit §9) — thuộc thuật toán, chưa sửa. |
| SCR-21 "Yêu cầu xóa dữ liệu" | Chưa có API → nút bị khóa + hướng dẫn liên hệ quản trị (không giả lập thành công). |
| SCR-22 nhật ký kiểm toán, "chờ duyệt", sức khỏe hệ thống | Chưa có API → ẩn. Chỉ hiện trạng thái *cấu hình* dịch vụ. |
| SCR-24/25 `review_status`, lưu trữ, lưu nháp | Chưa có schema → không hiện; xóa cứng có xác nhận gõ lại từ. Thao tác hàng loạt chỉ có "Xuất CSV". |
| SCR-10 định nghĩa tiếng Anh, bản dịch câu ví dụ, audio, "Báo lỗi nội dung" | Dữ liệu/API chưa có → ẩn. Phát âm dùng Web Speech của trình duyệt. |
| SCR-02 thông báo khóa đăng nhập | Không có cơ chế khóa (Q9) → bỏ. |
| SCR-29 ghi âm tối đa 5 s | Giữ giới hạn hiện có (18–30 s theo nhà cung cấp chấm) để không ảnh hưởng chấm điểm. |
| SCR-07 kỷ lục chuỗi ngày | Backend không lưu → ẩn. "Thời gian dự kiến" là ước tính (20 s/từ ôn, 45 s/từ mới), có ghi chú. |
| Trang giữ giao diện cũ trong khung mới | `QuizPage`, admin `Lessons`, `Exercises`, `UserDetail`, nội dung bên trong `StoryGamePage`/`SpeakingPage`, `ChatWidget` (nút AI Coach màu tím cũ). |
| `index.css` cũ (134 kB) | Vẫn nạp toàn cục vì các trang trên còn dùng; nên dọn khi các trang đó được làm lại. |
| Dữ liệu seed | Một số từ có "nghĩa" bằng tiếng Anh (ví dụ "A chance for advancement…") — lỗi nội dung, không phải UI. |
| Flashcard chế độ Recall/Cloze cũ | Bỏ để theo SCR-18 (lật thẻ + 4 mức). |
| Xác nhận khi đăng xuất | Bỏ; toast xác nhận thay thế. |
| `pages/LoginPage.jsx`, `pages/LoginPage.css` | Không còn được dùng nhưng **giữ nguyên** vì có thay đổi chưa commit của bạn — xóa khi tiện. |

---

## Checklist theo màn hình

Cột: Route & guard · Đủ trường spec · Dữ liệu API thật · Ẩn khi thiếu dữ liệu · Loading/empty/error · Copy tiếng Việt · Bàn phím & a11y · Responsive · Ảnh chụp. ◐ = có, kèm ghi chú ở bảng trên.

| Màn | Route | Trường | Data | Ẩn | States | Copy | A11y | Resp. | Ảnh |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| SCR-01 Landing | ☑ | ☑ | ◐ minh họa | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-02 Login | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-03 Register | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-04 Onboarding | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-05 Placement (Beta) | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-06 Placement result | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-07 Dashboard | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-08 Learning path | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-09 Catalog | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-10 Word detail | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-11 Meaning | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-12 Spelling | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-13 Context | ☑ | ◐ gõ từ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-14 Feedback đúng | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-15 Feedback sai | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-16 Summary | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-17 Review queue | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-18 Flashcards | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-19 Progress | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-20 History | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-21 Profile | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-22 Admin dashboard | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-23 Users | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-24 Vocabulary admin | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-25 Word editor | ☑ | ◐ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-26 Domains | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-27 Import | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |
| SCR-28 Story (Beta) | ☑ | ◐ giao diện cũ | ☑ | ☑ | ☑ | ☑ | ◐ | ◐ | ☑ |
| SCR-29 Speaking (Beta) | ☑ | ◐ giao diện cũ | ☑ | ☑ | ☑ | ☑ | ◐ | ◐ | ☑ |
| States (403/404/lỗi đăng nhập/toast) | ☑ | ☑ | — | — | ☑ | ☑ | ☑ | ☑ | ☑ |
| Mobile (Tổng quan, bài tập, phản hồi) | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ | ☑ |

### Learning-specific (Definition of Done)

- [x] Sau mỗi câu: đáp án đúng, kỹ năng được đo, điểm trước → sau, lịch ôn (NFR07).
- [x] Gửi lại sau lỗi mạng không tính trùng (cùng `attempt_id`/`review_id`; unique index phía server).
- [x] Chỉ kỹ năng được đo thay đổi (khớp backend; giải thích hiện khi sai).
- [x] Hàng đợi ôn sắp theo khả năng nhớ thấp nhất; trạng thái trống có thời điểm đến hạn tiếp theo.
