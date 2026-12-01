// Kept for backwards compatibility: every service imports `./api`.
// The real instance (env base URL, auth header, 401/403 handling) lives in lib/api.js.
export { default, API_BASE_URL } from "../lib/api";
