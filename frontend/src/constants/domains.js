import { normalizeApiError } from "../lib/errors";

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

export function formatApiError(error, fallback = "Không tải được dữ liệu. Thử lại sau ít phút.") {
  // Network errors and known backend messages come back in Vietnamese from lib/errors.
  if (!error?.response) return normalizeApiError(error).message;
  const detail = error.response.data?.detail;
  if ((typeof detail === "string" && detail.trim()) || Array.isArray(detail)) {
    return normalizeApiError(error).message;
  }
  return fallback;
}

export function clampPercent(value) {
  return Math.min(100, Math.max(0, Number(value) || 0));
}

export function formatPercent(value) {
  return Math.round(clampPercent(value) * 10) / 10;
}
