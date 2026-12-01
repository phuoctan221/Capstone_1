import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthProvider";
import { useToast } from "../ui/Toast";

/** Sign out, go to the login page and confirm with a toast. */
export function useLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  return useCallback(() => {
    logout();
    navigate("/login", { replace: true });
    toast.show({ id: "logged-out", tone: "ok", message: "Đã đăng xuất. Tiến độ học của bạn vẫn được lưu." });
  }, [logout, navigate, toast]);
}
