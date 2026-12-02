export const DOMAINS = [
  { id: "general", label: "General English", subtitle: "Tiếng Anh giao tiếp hằng ngày", glyph: "Aa", tone: "blue" },
  { id: "technology", label: "IT & Technology", subtitle: "Từ vựng công nghệ và kỹ thuật", glyph: "</>", tone: "violet" },
  { id: "business", label: "Business English", subtitle: "Tiếng Anh môi trường công việc", glyph: "↗", tone: "amber" },
];

export const SKILLS = [
  { id: "meaning", label: "Meaning", subtitle: "Nhận biết nghĩa", glyph: "◎", tone: "blue" },
  { id: "spelling", label: "Spelling", subtitle: "Viết chính xác", glyph: "⌨", tone: "violet" },
  { id: "context", label: "Context", subtitle: "Dùng từ trong câu", glyph: "▤", tone: "amber" },
];

export function domainOf(topic) {
  return DOMAINS.find((domain) => domain.id === String(topic || "").toLowerCase());
}

export function myDomains(user) {
  const interests = Array.isArray(user?.interests)
    ? user.interests.map((value) => String(value || "").toLowerCase())
    : [];
  return DOMAINS.filter((domain) => interests.includes(domain.id));
}

export function isAdmin(user) {
  return user?.role === "admin";
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isRecentlyOnline(value, withinMinutes = 5) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const diffMs = Date.now() - date.getTime();
  return diffMs >= 0 && diffMs <= withinMinutes * 60 * 1000;
}

// Known English (or unaccented) server messages and what learners should see instead.
const API_MESSAGES = {
  "Incorrect email or password": "Email hoặc mật khẩu không đúng.",
  "Account is locked": "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.",
  "Email already registered": "Email này đã được đăng ký. Hãy đăng nhập hoặc dùng email khác.",
  "Not authenticated": "Vui lòng đăng nhập để tiếp tục.",
  "Invalid token": "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.",
  "Session expired. Please log in again.": "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  "Admin privileges required": "Bạn không có quyền truy cập khu vực quản trị.",
  "Invalid, expired, or locked verification code": "Mã xác minh không đúng, đã hết hạn hoặc đã bị khóa.",
  "Complete every unit in this level before taking the assessment":
    "Hãy hoàn thành tất cả unit của cấp độ này trước khi làm bài đánh giá.",
  "Assessment retry cooldown is still active": "Bạn vừa làm bài đánh giá. Vui lòng thử lại sau ít phút.",
  "Assessment attempt has expired": "Bài đánh giá đã hết thời gian. Vui lòng làm lại.",
  "Assessment attempt not found": "Bài đánh giá đã hết thời gian. Vui lòng làm lại.",
  "Assessment attempt not found or expired": "Bài đánh giá đã hết thời gian. Vui lòng làm lại.",
  "Level assessment has already been passed": "Bạn đã vượt qua bài đánh giá của cấp độ này.",
  "Not enough assessment questions are available": "Chưa đủ câu hỏi để tạo bài đánh giá. Vui lòng thử lại sau.",
  "User not found": "Không tìm thấy tài khoản.",
  "Lesson not found": "Không tìm thấy bài học.",
  "Vocabulary not found": "Không tìm thấy từ vựng.",
  "Domain not found": "Không tìm thấy lĩnh vực.",
  "Session not found": "Không tìm thấy phiên học.",
  "Not found": "Không tìm thấy dữ liệu.",
  "Lesson has no words": "Bài học này chưa có từ vựng.",
  "Lesson does not have enough words for exercises": "Bài học này chưa đủ từ vựng để luyện tập.",
  "No exercise items available for this lesson": "Bài học này chưa có bài tập.",
  "Not enough words for a quiz": "Bài học này chưa đủ từ vựng để làm bài kiểm tra.",
  "Quiz question expired": "Bài kiểm tra đã hết hạn. Vui lòng làm lại.",
  "Session is already finished": "Phiên học này đã kết thúc.",
  "Attempt ID was used for a different answer": "Câu trả lời này đã được gửi trước đó.",
  "No validated cloze context for this word": "Từ này chưa có câu ví dụ để luyện Context.",
  "You cannot remove your own admin role": "Bạn không thể tự bỏ quyền quản trị của mình.",
  "You cannot lock your own account": "Bạn không thể tự khóa tài khoản của mình.",
  "You cannot delete your own account": "Bạn không thể tự xóa tài khoản của mình.",
  "Cannot lock the last active admin": "Không thể khóa quản trị viên cuối cùng đang hoạt động.",
  "Cannot demote the last active admin": "Không thể hạ quyền quản trị viên cuối cùng đang hoạt động.",
  "Cannot delete the last active admin": "Không thể xóa quản trị viên cuối cùng đang hoạt động.",
  "Role must be user or admin": "Vai trò phải là học viên hoặc quản trị viên.",
  "Exercise item already exists": "Bài tập này đã tồn tại.",
  "The correct answer must be one of the options": "Đáp án đúng phải nằm trong các lựa chọn.",
  "Meaning questions need at least two options": "Câu hỏi Nghĩa cần ít nhất hai lựa chọn.",
  "Question options must be distinct and nonempty": "Các lựa chọn phải khác nhau và không được để trống.",
  "No fields to update": "Không có thay đổi nào để lưu.",
  "Vui long chon it nhat mot linh vuc quan tam": "Vui lòng chọn ít nhất một lĩnh vực quan tâm.",
  "Linh vuc quan tam khong hop le": "Lĩnh vực quan tâm không hợp lệ.",
  "Ten hien thi phai tu 3 den 30 ky tu": "Tên hiển thị phải từ 3 đến 30 ký tự.",
  "AI khong goi y duoc tu nao cho chu de nay.": "AI không gợi ý được từ nào cho chủ đề này.",
};

const API_MESSAGE_PATTERNS = [
  [/^Complete Unit (\d+) before opening Unit (\d+)$/, (unit, next) => `Hãy hoàn thành Unit ${unit} trước khi mở Unit ${next}.`],
  [/^unit must be between 1 and (\d+)$/, (count) => `Unit phải nằm trong khoảng từ 1 đến ${count}.`],
  [/^AI (generation failed|goi y that bai|batch that bai)\b/i, () => "AI chưa tạo được nội dung. Vui lòng thử lại."],
];

// Messages that already contain Vietnamese letters are shown as they are.
const VIETNAMESE_LETTERS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

/** Turn a server `detail` string into Vietnamese; unknown English messages become `fallback`. */
export function translateApiDetail(detail, fallback = "Đã có lỗi xảy ra. Vui lòng thử lại.") {
  const text = String(detail || "").trim();
  if (!text) return fallback;
  if (API_MESSAGES[text]) return API_MESSAGES[text];
  for (const [pattern, build] of API_MESSAGE_PATTERNS) {
    const match = text.match(pattern);
    if (match) return build(...match.slice(1));
  }
  return VIETNAMESE_LETTERS.test(text) ? text : fallback;
}

export function formatApiError(error, fallback = "Không thể tải dữ liệu. Vui lòng thử lại.") {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return translateApiDetail(detail, fallback);
  if (Array.isArray(detail)) return "Thông tin gửi lên chưa hợp lệ. Vui lòng kiểm tra lại.";
  if (!error?.response) return "Không kết nối được máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.";
  return fallback;
}

export function clampPercent(value) {
  return Math.min(100, Math.max(0, Number(value) || 0));
}

export function formatPercent(value) {
  return Math.round(clampPercent(value) * 10) / 10;
}
