/**
 * Turn any Axios/JS error into `{ status, code, message, detail }` with a
 * Vietnamese, actionable message (brief §5.7: say what happened and how to fix it,
 * no apologies, no stack traces).
 *
 * - Known backend `detail` strings are translated (KNOWN_DETAILS).
 * - Other string details pass through unchanged (many are already Vietnamese and
 *   carry information the user needs, e.g. lesson unlock rules).
 * - Missing details fall back to a message per HTTP status.
 */

export const LOCKED_MESSAGE = "Tài khoản đã bị khóa. Liên hệ quản trị viên.";
export const SESSION_EXPIRED_MESSAGE = "Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục.";
export const NETWORK_MESSAGE = "Không kết nối được máy chủ. Kiểm tra kết nối mạng rồi thử lại.";

const KNOWN_DETAILS = {
  "Incorrect email or password": ["invalid_credentials", "Email hoặc mật khẩu không đúng."],
  "Email already registered": ["email_taken", "Email này đã được đăng ký. Bạn có thể đăng nhập bằng email này."],
  "Account is locked": ["account_locked", LOCKED_MESSAGE],
  "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.": ["account_locked", LOCKED_MESSAGE],
  "Admin privileges required": ["forbidden", "Thao tác này chỉ dành cho quản trị viên."],
  "Invalid, expired, or locked verification code": [
    "otp_invalid",
    "Mã xác minh không đúng, đã hết hạn hoặc bị khóa. Yêu cầu mã mới rồi thử lại.",
  ],
  "Ten hien thi phai tu 3 den 30 ky tu": ["validation", "Tên hiển thị phải có từ 3 đến 30 ký tự."],
  "Linh vuc quan tam khong hop le": ["validation", "Lĩnh vực quan tâm không hợp lệ. Chọn lại từ danh sách."],
  "Vui long chon it nhat mot linh vuc quan tam": ["validation", "Chọn ít nhất một lĩnh vực quan tâm."],
  "You cannot lock your own account": ["self_action", "Bạn không thể tự khóa tài khoản của mình."],
  "You cannot remove your own admin role": ["self_action", "Bạn không thể tự gỡ quyền quản trị của mình."],
  "You cannot delete your own account": ["self_action", "Bạn không thể tự xóa tài khoản của mình."],
  "Cannot demote the last active admin": ["last_admin", "Hệ thống cần ít nhất một quản trị viên đang hoạt động."],
  "Cannot lock the last active admin": ["last_admin", "Hệ thống cần ít nhất một quản trị viên đang hoạt động."],
  "Cannot delete the last active admin": ["last_admin", "Hệ thống cần ít nhất một quản trị viên đang hoạt động."],
  "Vocabulary not found": ["not_found", "Không tìm thấy từ vựng này. Có thể từ đã bị xóa."],
  "Lesson not found": ["not_found", "Không tìm thấy bài học này."],
  "Session not found": ["not_found", "Không tìm thấy phiên học. Bắt đầu một phiên mới."],
  "Session is already finished": ["session_finished", "Phiên học đã kết thúc. Bắt đầu một phiên mới để tiếp tục."],
};

const STATUS_MESSAGES = {
  400: "Yêu cầu chưa hợp lệ. Kiểm tra lại thông tin rồi thử lại.",
  401: SESSION_EXPIRED_MESSAGE,
  403: "Bạn không có quyền thực hiện thao tác này.",
  404: "Không tìm thấy dữ liệu yêu cầu.",
  409: "Dữ liệu đã tồn tại hoặc vừa được thay đổi. Tải lại rồi thử lại.",
  413: "Tệp quá lớn. Chọn tệp nhỏ hơn.",
  422: "Dữ liệu chưa hợp lệ. Kiểm tra lại các trường đã nhập.",
  429: "Bạn thao tác quá nhanh. Đợi một lúc rồi thử lại.",
};
const SERVER_ERROR_MESSAGE = "Máy chủ đang gặp sự cố. Thử lại sau ít phút.";

/**
 * @param {unknown} error
 * @returns {{status: number, code: string, message: string, detail: unknown}}
 */
export function normalizeApiError(error) {
  if (error && typeof error === "object" && error.apiError) return error.apiError;

  const response = error?.response;
  if (!response) {
    const timedOut = error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT";
    return {
      status: 0,
      code: timedOut ? "timeout" : "network",
      message: timedOut ? "Máy chủ phản hồi quá lâu. Thử lại sau ít phút." : NETWORK_MESSAGE,
      detail: null,
    };
  }

  const status = Number(response.status) || 0;
  const detail = response.data?.detail;

  if (status === 401) {
    const known = typeof detail === "string" ? KNOWN_DETAILS[detail] : null;
    // Login with a wrong password is also a 401 and must keep its own message.
    if (known) return { status, code: known[0], message: known[1], detail };
    return { status, code: "session_expired", message: SESSION_EXPIRED_MESSAGE, detail };
  }

  if (typeof detail === "string" && detail.trim()) {
    const known = KNOWN_DETAILS[detail.trim()];
    if (known) return { status, code: known[0], message: known[1], detail };
    return { status, code: `http_${status}`, message: detail.trim(), detail };
  }

  if (Array.isArray(detail)) {
    return { status, code: "validation", message: STATUS_MESSAGES[422], detail };
  }

  const message = status >= 500 ? SERVER_ERROR_MESSAGE : STATUS_MESSAGES[status] || SERVER_ERROR_MESSAGE;
  return { status, code: status >= 500 ? "server_error" : `http_${status}`, message, detail };
}

/** Convenience: only the message. */
export function errorMessage(error, fallback) {
  return normalizeApiError(error).message || fallback || SERVER_ERROR_MESSAGE;
}

export function isLockedError(error) {
  return normalizeApiError(error).code === "account_locked";
}
