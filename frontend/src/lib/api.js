/**
 * The single Axios instance for the whole client.
 *
 * - baseURL from `VITE_API_BASE_URL` (default `/api`, proxied by Vite in dev and
 *   by Nginx in production).
 * - Attaches `Authorization: Bearer <token>`.
 * - 401 on a protected call -> clears the session; the route guards then send the
 *   user to `/login?next=<current page>`.
 * - 403 "account locked" -> clears the session and shows
 *   "Tài khoản đã bị khóa. Liên hệ quản trị viên."
 * - Every rejected error gets `error.apiError = {status, code, message, detail}`.
 *   The original Axios error is still rejected so `error.response` keeps working
 *   for existing pages.
 */
import axios from "axios";
import { clearSession, getToken } from "../auth/session";
import { LOCKED_MESSAGE, SESSION_EXPIRED_MESSAGE, normalizeApiError } from "./errors";
import { notify } from "./notify";

export const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");

const api = axios.create({ baseURL: API_BASE_URL });

/** Calls whose 401/403 means "wrong credentials", not "session ended". */
const CREDENTIAL_ENDPOINTS = /^\/?auth\/(login|register|password-reset)/;

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const apiError = normalizeApiError(error);
    error.apiError = apiError;

    const url = String(error.config?.url || "");
    const isCredentialCall = CREDENTIAL_ENDPOINTS.test(url);
    const hadSession = Boolean(getToken());

    if (!isCredentialCall && hadSession) {
      if (apiError.status === 401) {
        clearSession();
        notify({ id: "session-expired", tone: "info", message: SESSION_EXPIRED_MESSAGE });
      } else if (apiError.code === "account_locked") {
        clearSession();
        notify({ id: "account-locked", tone: "bad", message: LOCKED_MESSAGE, duration: 0 });
      }
    }
    return Promise.reject(error);
  },
);

export default api;
