/**
 * Client password policy (brief SCR-03): at least 8 characters with letters and digits.
 * The server still accepts ≥ 6 so existing accounts keep working; this check is
 * stricter, never weaker.
 */
export function passwordProblems(value) {
  const text = String(value || "");
  if (text.length < 8) return "Mật khẩu cần ít nhất 8 ký tự.";
  if (!/[A-Za-zÀ-ỹ]/.test(text) || !/\d/.test(text)) return "Mật khẩu cần có cả chữ và số.";
  return null;
}

/**
 * 0–4 strength score for the meter.
 * 1 = length ≥ 8, +1 letters and digits, +1 upper and lower case, +1 symbol or length ≥ 12.
 */
export function passwordStrength(value) {
  const text = String(value || "");
  if (!text) return 0;
  let score = text.length >= 8 ? 1 : 0;
  if (/[A-Za-z]/.test(text) && /\d/.test(text)) score += 1;
  if (/[a-z]/.test(text) && /[A-Z]/.test(text)) score += 1;
  if (/[^A-Za-z0-9]/.test(text) || text.length >= 12) score += 1;
  return Math.min(4, score);
}

export const STRENGTH_LABEL = ["Quá ngắn", "Yếu", "Trung bình", "Khá mạnh", "Mạnh"];
