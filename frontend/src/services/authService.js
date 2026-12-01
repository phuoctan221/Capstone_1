import api from "./api";
import {
  clearSession,
  getToken,
  getUser,
  setSession,
  setStoredUser,
} from "../auth/session";

// Storage helpers moved to auth/session.js; re-exported so existing imports keep working.
export { clearSession, getToken, getUser, setSession };

/** Keep the token, replace the cached user (after /auth/me, profile edits, avatar upload). */
function storeUser(user) {
  const token = getToken();
  if (token) setSession(token, user);
  else setStoredUser(user);
}

/**
 * @param {string} email
 * @param {string} password
 * @param {{remember?: boolean}} [options] remember=false keeps the session only for this tab.
 */
export async function login(email, password, options = {}) {
  const { data } = await api.post("/auth/login", { email, password });
  setSession(data.access_token, data.user, { remember: options.remember ?? true });
  return data;
}

export async function register(username, email, password, options = {}) {
  const { data } = await api.post("/auth/register", {
    username,
    email,
    password,
  });
  setSession(data.access_token, data.user, { remember: options.remember ?? true });
  return data;
}

export async function fetchMe() {
  const { data } = await api.get("/auth/me");
  storeUser(data);
  return data;
}

export async function refreshUser() {
  return fetchMe();
}

export async function updateProfile(payload) {
  const { data } = await api.put("/auth/me", payload);
  storeUser(data);
  return data;
}

export async function uploadAvatar(file) {
  const body = new FormData();
  body.append("avatar", file);
  const { data } = await api.post("/auth/me/avatar", body);
  storeUser(data);
  return data;
}

export async function completeOnboarding(payload) {
  const { data } = await api.post("/auth/onboarding", payload);
  storeUser(data);
  return data;
}

export async function changePassword(payload) {
  const { data } = await api.put("/auth/password", payload);
  const token = getToken();
  const currentUser = getUser();
  // The backend rotates token_version; keep the user signed in with the new token.
  if (data?.access_token && token && currentUser) {
    setSession(data.access_token, currentUser);
  }
  return data;
}

export async function requestPasswordReset(email) {
  const { data } = await api.post("/auth/password-reset/request", { email });
  return data;
}

export async function verifyPasswordReset(email, otp) {
  const { data } = await api.post("/auth/password-reset/verify", { email, otp });
  return data;
}

export async function confirmPasswordReset(email, otp, newPassword) {
  const { data } = await api.post("/auth/password-reset/confirm", { email, otp, new_password: newPassword });
  return data;
}
