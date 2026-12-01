/**
 * vi-VN formatting helpers (brief §5.10).
 * Numbers: 2.340 · decimals: 9,4 · dates: dd/MM/yyyy · relative time for "last active".
 * Every helper returns "" for missing/invalid input so callers can hide the field
 * instead of rendering "undefined", "null" or "NaN".
 */

const LOCALE = "vi-VN";

function toDate(value) {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isNumber(value) {
  return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
}

/** 2340 -> "2.340" */
export function formatNumber(value, options = {}) {
  if (!isNumber(value)) return "";
  return Number(value).toLocaleString(LOCALE, { maximumFractionDigits: 1, ...options });
}

/** 9400 -> "9,4 s" */
export function formatSeconds(ms) {
  if (!isNumber(ms)) return "";
  return `${(Number(ms) / 1000).toLocaleString(LOCALE, { maximumFractionDigits: 1 })} s`;
}

/** 0.873 -> "87%" */
export function formatPercent(ratio, digits = 0) {
  if (!isNumber(ratio)) return "";
  return `${(Number(ratio) * 100).toLocaleString(LOCALE, { maximumFractionDigits: digits })}%`;
}

/** -> "02/12/2026" */
export function formatDate(value) {
  const date = toDate(value);
  if (!date) return "";
  return date.toLocaleDateString(LOCALE, { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** -> "02/12/2026 14:05" */
export function formatDateTime(value) {
  const date = toDate(value);
  if (!date) return "";
  const time = date.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${formatDate(date)} ${time}`;
}

/** -> "vừa xong", "5 phút trước", "3 giờ trước", "hôm qua", "4 ngày trước", or a date. */
export function formatRelative(value, now = new Date()) {
  const date = toDate(value);
  if (!date) return "";
  const diffSec = Math.round((now.getTime() - date.getTime()) / 1000);
  if (diffSec < 0) return formatDateTime(date);
  if (diffSec < 60) return "vừa xong";
  const minutes = Math.floor(diffSec / 60);
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "hôm qua";
  if (days < 30) return `${days} ngày trước`;
  return formatDate(date);
}

/** Greeting by local hour: "Chào buổi sáng" / "Chào buổi chiều" / "Chào buổi tối". */
export function greeting(now = new Date()) {
  const hour = now.getHours();
  if (hour < 11) return "Chào buổi sáng";
  if (hour < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

/** "Nguyễn Minh" -> "NM"; "minh" -> "M". */
export function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0].charAt(0);
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
  return `${first}${last}`.toUpperCase();
}
