/** Where a signed-in user lands by default. */
export function homeFor(user) {
  if (!user) return "/login";
  if (user.role === "admin") return "/admin";
  if (user.onboarded === false) return "/onboarding";
  return "/dashboard";
}

const AUTH_PAGES = /^\/(login|register|forgot-password)(\/|$|\?)/;

/**
 * Validate a `?next=` value so it can only point inside this app.
 * Rejects absolute URLs, protocol-relative URLs (`//evil.com`), backslashes
 * and the auth pages themselves (to avoid redirect loops).
 * @returns {string|null}
 */
export function safeNextPath(raw) {
  if (typeof raw !== "string" || !raw) return null;
  let value;
  try {
    value = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  if (AUTH_PAGES.test(value)) return null;
  return value;
}

/** Landing page after sign-in: a safe `next` the user may open, else their home. */
export function postLoginPath(user, rawNext) {
  const next = safeNextPath(rawNext);
  if (!next) return homeFor(user);
  if (next.startsWith("/admin") && user?.role !== "admin") return homeFor(user);
  if (user?.role !== "admin" && user?.onboarded === false && !next.startsWith("/onboarding")) {
    return "/onboarding";
  }
  return next;
}

/** `/login?next=…` for the given location. */
export function loginPathFor(location) {
  const current = `${location?.pathname || "/"}${location?.search || ""}`;
  if (!current || current === "/" || AUTH_PAGES.test(current)) return "/login";
  return `/login?next=${encodeURIComponent(current)}`;
}
