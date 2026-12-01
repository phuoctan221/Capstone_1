/**
 * Session storage for the JWT and the cached user object.
 *
 * "Ghi nhớ đăng nhập" on  -> localStorage (survives browser restarts)
 * "Ghi nhớ đăng nhập" off -> sessionStorage (cleared when the tab closes)
 *
 * Every change dispatches the `auth-change` window event so AuthProvider (and the
 * legacy `hooks/useAuth`) re-render. This module has no imports on purpose: the
 * Axios instance depends on it, so it must not depend on the Axios instance.
 */

const TOKEN_KEY = "token";
const USER_KEY = "user";
export const AUTH_CHANGE_EVENT = "auth-change";

/** Per-user data kept in sessionStorage that must not leak to the next account. */
const USER_SESSION_KEYS = ["sv_learning_assistant_history", "onb_level"];

function storage(kind) {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null; // Private mode or storage disabled.
  }
}

function read(kind, key) {
  try {
    return storage(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(kind, key, value) {
  try {
    storage(kind)?.setItem(key, value);
  } catch {
    // Quota exceeded or storage disabled: the in-memory React state still works.
  }
}

function remove(kind, key) {
  try {
    storage(kind)?.removeItem(key);
  } catch {
    // ignore
  }
}

/** Which storage currently holds the token ("local", "session" or null). */
function currentKind() {
  if (read("local", TOKEN_KEY)) return "local";
  if (read("session", TOKEN_KEY)) return "session";
  return null;
}

function emit() {
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function getToken() {
  return read("local", TOKEN_KEY) || read("session", TOKEN_KEY);
}

export function getUser() {
  const kind = currentKind() || "local";
  const raw = read(kind, USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    remove(kind, USER_KEY);
    return null;
  }
}

/** True when the current session was created with "Ghi nhớ đăng nhập". */
export function isRemembered() {
  return currentKind() !== "session";
}

/**
 * Store a token + user.
 * @param {string} token
 * @param {object} user
 * @param {{remember?: boolean}} [options] When omitted, the storage that already
 *   holds the session is kept (used when refreshing the user or rotating the token).
 */
export function setSession(token, user, options = {}) {
  const remember = options.remember ?? currentKind() !== "session";
  const target = remember ? "local" : "session";
  const other = remember ? "session" : "local";
  remove(other, TOKEN_KEY);
  remove(other, USER_KEY);
  write(target, TOKEN_KEY, token);
  write(target, USER_KEY, JSON.stringify(user ?? null));
  emit();
}

/** Replace the cached user without touching the token. */
export function setStoredUser(user) {
  const kind = currentKind() || "local";
  write(kind, USER_KEY, JSON.stringify(user ?? null));
  emit();
}

/** Remove everything tied to the signed-in account. */
export function clearSession() {
  for (const kind of ["local", "session"]) {
    remove(kind, TOKEN_KEY);
    remove(kind, USER_KEY);
  }
  for (const key of USER_SESSION_KEYS) remove("session", key);
  emit();
}
