# SmartVocab AI — UI changelog

Nhật ký thay đổi giao diện theo `CLAUDE_CODE_UI_REDESIGN.md`. Mỗi phase ghi: đã làm gì, lệch khỏi brief ở đâu và vì sao, còn thiếu gì, khoảng trống API.
Nhánh: `feature/ui-redesign` (tách từ `feature/level-test-and-last-active` @ `7d7a60a`).

---

## Phase 0 — Audit (02/12/2026)

- `docs/ui-audit.md`: hiện trạng routes, trang, service/endpoint, auth, CSS, XSS, luồng nộp đáp án, ánh xạ SCR-01…29, câu hỏi blocking.
- `docs/ui-reference/`: mockup tĩnh (giải nén từ `SmartVocab_UI_Reference.zip`).
- Câu hỏi Q1–Q10 được trả lời "theo đề xuất".

---

## Phase 1 — Foundations (02/12/2026)

### Đã làm

| Hạng mục | File |
|---|---|
| Dependency | `@fontsource/fira-sans`, `@fontsource/lora`, `lucide-react`, `clsx` |
| Token + base | `src/styles/tokens.css` (đúng bộ token §3.1), `src/styles/base.css` (reset, font, focus ring `--focus-color`, `.sr-only`, `prefers-reduced-motion`) |
| Font | Fira Sans 400/500/600, Lora 500/600 + italic 400, tự host, `font-display: swap`, có subset tiếng Việt |
| API | `src/lib/api.js` (Axios duy nhất, `VITE_API_BASE_URL` mặc định `/api`), `src/lib/errors.js` (chuẩn hóa `{status, code, message, detail}` + dịch thông báo backend sang tiếng Việt), `src/lib/notify.js`, `src/lib/format.js` (vi-VN) · `services/api.js` chỉ re-export |
| Auth | `src/auth/session.js` (ghi nhớ đăng nhập → `localStorage`, không → `sessionStorage`), `src/auth/AuthProvider.jsx` + `useAuth()`, `src/auth/redirects.js` (`homeFor`, `safeNextPath`, `postLoginPath`), `src/auth/guards.jsx` (`RequireAuth`, `RequireRole`, `RequireOnboarded`, `RequireNotOnboarded`, `RedirectIfAuthed`, `RootRedirect`) |
| Layout | `components/layout/`: `AppShell`, `AdminShell` (lazy), `FocusLayout`, `PublicLayout`, `BareLayout`, `Sidebar`, `Topbar`, `BottomTabBar`, `Logo`, `BootScreen`, `PageSkeleton`, `navItems.js` |
| UI tối thiểu | `components/ui/`: `Button`, `IconButton`, `Icon`, `Spinner`, `Pill`/`CefrBadge`, `Avatar`, `EmptyState`, `Skeleton`, `Menu` (+ `MenuItem`, `MenuItemCheckbox`), `Toast` (`ToastProvider`, `useToast`) |
| Hệ thống | `components/system/ErrorBoundary.jsx` (có nhận diện lỗi tải chunk sau khi deploy), `features/system/ForbiddenPage.jsx` (403), `features/system/NotFoundPage.jsx` (404) |
| Routing | `src/routes.jsx` (mọi trang `React.lazy`), `App.jsx`, `main.jsx` (Router → Toast → Auth) |
| Khác | `frontend/.env.example`, `index.html` theme-color `#0B6E4F`, hooks `useDocumentTitle`, `useDueCount` |
| Đã xóa | `components/Navbar.jsx`, `components/AdminLayout.jsx`, `components/AdminLayout.css` (thay bằng shell mới) |

### Route & chuyển hướng

| URL | Trước | Sau |
|---|---|---|
| Trang cần đăng nhập khi chưa đăng nhập | `/login` | `/login?next=<trang hiện tại>` |
| `/admin/*` với learner | chuyển về `/dashboard` | **trang 403** trong AppShell, giữ nguyên URL |
| `/admin/<không tồn tại>` | — | 404 trong AdminShell |
| URL lạ | về trang chủ/đăng nhập | **trang 404** |
| `/onboarding` | — | → `/onboarding/level` (trang cũ, Phase 4 làm lại) |
| `/flashcards` | FlashcardPage | → `/review/flashcards` |
| `/review` | — | → `/review/flashcards` (Phase 3 thay bằng hàng đợi SCR-17) |
| `/games`, `/games/story` | StoryGamePage | → `/story` (giữ query `?story=`) |
| Luyện tập / Quiz / Assessment | trong Navbar | `FocusLayout` (không sidebar) |

### Quyết định & lệch khỏi brief

1. **CSS Modules** cho mọi component mới (brief cho chọn CSS Modules hoặc BEM). Lý do: `index.css` cũ có 3 382 dòng class toàn cục; CSS Modules cô lập hoàn toàn trong lúc chuyển tiếp. `index.css` được nạp **trước** `tokens.css` nên token mới thắng các biến cũ trùng tên (`--muted`, `--surface`, `--danger`).
2. **Token bổ sung** ngoài danh sách §3.1 (không đổi giá trị nào của brief): `--focus-color`, `--sidebar-rail`, `--topbar-h`, `--tabbar-h`, `--page-pad`, `--z-*`.
3. **Admin được mở giao diện học viên** (mục "Giao diện học viên" trong nav admin của mockup). Trước đây admin vào `/dashboard` bị đẩy về `/admin`. Admin không bị bắt onboarding.
4. **Chip XP chưa có "· Cấp N"**: `/auth/me` không trả `level`; tôi không chép bảng ngưỡng XP của backend sang frontend (tránh lệch thuật toán). Sẽ hiện khi backend thêm `level` (Phase 5, xem dưới).
5. **Chuông thông báo** = bật/tắt "Nhắc học hằng ngày" (tính năng có thật, `useDailyReminder`). Không có chấm đỏ "chưa đọc" vì hệ thống không có thông báo — không giả lập.
6. **Ô tìm kiếm toàn cục** (Ctrl/⌘+K) → `/vocabulary?q=…`; `VocabularyPage` đọc `q`. Trên điện thoại ô tìm kiếm thành nút biểu tượng (mockup mobile không có ô tìm kiếm). Admin chưa có ô tìm kiếm (làm cùng các màn admin ở Phase 4).
7. **Nav ẩn mục chưa có trang**: "Lịch sử học" (Phase 3) và "Nhập dữ liệu" (Phase 4) sẽ xuất hiện khi trang được làm, để nav không dẫn tới trang trống. Admin giữ "Bài học", "Câu hỏi" (Q7).
8. **Đăng xuất không còn hộp xác nhận**: đây là thao tác chủ động trong menu, tiến độ đã lưu ở server; toast "Đã đăng xuất…" xác nhận. ConfirmDialog mới sẽ có ở Phase 2 nếu nhóm muốn giữ bước xác nhận.
9. **Lỗi mạng lúc khởi động** không còn xóa phiên (trước đây đá ra trang đăng nhập); chỉ 401/403 mới xóa phiên. Trang sẽ hiển thị lỗi kèm "Thử lại".
10. **Responsive cơ bản đã có** (đầy đủ ở Phase 6): sidebar đầy đủ ≥ 1280 px, thanh biểu tượng 768–1279 px, `BottomTabBar` < 768 px; toast và nút AI Coach tự tránh thanh tab.

### Chưa làm trong Phase 1 (có chủ đích)

- **Đọc `?next=` và checkbox "Ghi nhớ đăng nhập" trên form đăng nhập**: `LoginPage.jsx` đang có thay đổi chưa commit của bạn (ẩn khối tài khoản demo), nên tôi không sửa file này. `RedirectIfAuthed` đã hỗ trợ `next`, `login(email, pw, {remember})` đã sẵn sàng; form sẽ dùng khi dựng lại SCR-02 ở Phase 4.
- ESLint / Prettier / Vitest + `/__ui` showcase → Phase 2.
- Các trang cũ vẫn giữ giao diện cũ bên trong shell mới cho tới Phase 3–4.

### Khoảng trống API phát hiện thêm

| Cần | Hiện trạng | Đề xuất (Phase 5) |
|---|---|---|
| Cấp độ XP trên topbar | `/auth/me` không có `level` | Thêm `level` (= `level_from_xp(xp)`) vào `UserOut` — chỉ thêm trường |

### Kiểm tra

- `npm run build`: sạch, không cảnh báo. JS tải ban đầu **234 kB → 60 kB** (vendor 166 kB và axios 51 kB không đổi); mỗi trang là một chunk riêng; CSS admin chỉ tải khi vào `/admin`.
- Smoke test trình duyệt (Edge headless, API giả lập, không chạm DB thật): **37/37 đạt**. Gồm: chuyển hướng `next`, sidebar/badge/chip, Ctrl+K, menu bằng bàn phím (↓/↑/Esc trả focus), redirect URL cũ, 403 cho learner, 404, đăng xuất, admin shell, phiên hết hạn → toast + `next`, tài khoản bị khóa → toast, onboarding với phiên `sessionStorage`, 375 px (tab bar, không cuộn ngang), thanh biểu tượng ở 1100 px, FocusLayout, không lỗi runtime.

---

## Checklist theo màn hình (cập nhật từ Phase 3)

Cột: Route & guard · Đủ trường spec · Dữ liệu API thật · Ẩn khi không có dữ liệu · Trạng thái (loading/empty/error) · Copy tiếng Việt · Bàn phím & a11y · Responsive · Ảnh chụp

| Màn | Route | Data | Ẩn | States | Copy | A11y | Resp. | Ảnh |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| SCR-01 Landing | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-02 Login | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-03 Register | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-04 Onboarding | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-05 Placement (Beta) | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-06 Placement result | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-07 Dashboard | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-08 Learning path | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-09 Catalog | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-10 Word detail | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-11 Exercise Meaning | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-12 Exercise Spelling | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-13 Exercise Context | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-14 Feedback correct | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-15 Feedback incorrect | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-16 Session summary | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-17 Review queue | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-18 Flashcards | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-19 Progress | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-20 History | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-21 Profile | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-22 Admin dashboard | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-23 Users | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-24 Vocabulary admin | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-25 Word editor | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-26 Domains | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-27 Import | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-28 Story (Beta) | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| SCR-29 Speaking (Beta) | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ | ☐ |
| States (403/404/toast/empty) | ☑ 403, 404, toast | | | | | | | ☐ |
