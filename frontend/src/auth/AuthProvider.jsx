import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AUTH_CHANGE_EVENT, clearSession, getToken, getUser } from "./session";
import * as authService from "../services/authService";

const AuthContext = createContext(null);

/** Minimum gap between background `/auth/me` refreshes (XP/streak chips). */
const REFRESH_GAP_MS = 30_000;

function readSession() {
  return { token: getToken(), user: getUser() };
}

/**
 * Owns the signed-in session for the whole app.
 *
 * Exposes (via `useAuth()`):
 * - `status`: "checking" while the stored token is being verified, then "ready"
 * - `token`, `user`, `role` ("user" | "admin" | null), `onboarded`, `isAuthenticated`, `isAdmin`
 * - `login(email, password, {remember})`, `register(username, email, password)`
 * - `logout()` clears token, cached user and per-user session data
 * - `refreshUser({force})` re-reads `/auth/me` (throttled unless `force`)
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const [status, setStatus] = useState(() => (getToken() ? "checking" : "ready"));
  const lastRefresh = useRef(0);

  // Follow every change made through auth/session.js, in this tab or another one.
  useEffect(() => {
    const sync = () => setSession(readSession());
    window.addEventListener(AUTH_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUTH_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Verify a stored token once on start-up.
  useEffect(() => {
    if (!getToken()) return undefined;
    let active = true;
    authService
      .fetchMe()
      .then(() => {
        lastRefresh.current = Date.now();
      })
      .catch((error) => {
        // 401/403 are handled by the Axios interceptor (session cleared). On a network
        // error we keep the cached user so pages can show their own retry state.
        const code = error?.response?.status;
        if (code === 401 || code === 403) clearSession();
      })
      .finally(() => {
        if (active) setStatus("ready");
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password, options) => {
    const data = await authService.login(email, password, options);
    lastRefresh.current = Date.now();
    return data;
  }, []);

  const register = useCallback(async (username, email, password, options) => {
    const data = await authService.register(username, email, password, options);
    lastRefresh.current = Date.now();
    return data;
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, []);

  const refreshUser = useCallback(async ({ force = false } = {}) => {
    if (!getToken()) return null;
    if (!force && Date.now() - lastRefresh.current < REFRESH_GAP_MS) return getUser();
    lastRefresh.current = Date.now();
    try {
      return await authService.fetchMe();
    } catch {
      return getUser();
    }
  }, []);

  const value = useMemo(() => {
    const user = session.token ? session.user : null;
    const role = user ? (user.role === "admin" ? "admin" : "user") : null;
    return {
      status,
      token: session.token,
      user,
      role,
      onboarded: user ? user.onboarded !== false : false,
      isAuthenticated: Boolean(session.token && user),
      isAdmin: role === "admin",
      login,
      register,
      logout,
      refreshUser,
    };
  }, [session, status, login, register, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** @returns {object} The session value documented on `AuthProvider`. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth() must be used inside <AuthProvider>.");
  return context;
}
