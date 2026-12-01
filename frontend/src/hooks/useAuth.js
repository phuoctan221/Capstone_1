import { useAuth as useAuthContext } from "../auth/AuthProvider";

/**
 * Legacy shim: older pages call `const user = useAuth()` and expect the user
 * object (or null). New code should import `useAuth` from `auth/AuthProvider`,
 * which returns the full session (`{ user, role, status, login, logout, … }`).
 */
export function useAuth() {
  return useAuthContext().user;
}
