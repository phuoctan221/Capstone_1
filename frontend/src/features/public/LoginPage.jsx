import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Input, { PasswordInput } from "../../components/ui/Input";
import Checkbox from "../../components/ui/Checkbox";
import Button from "../../components/ui/Button";
import Callout from "../../components/ui/Callout";
import { useAuth } from "../../auth/AuthProvider";
import { postLoginPath } from "../../auth/redirects";
import { normalizeApiError } from "../../lib/errors";
import AuthLayout from "./AuthLayout";
import styles from "./forms.module.css";

/** SCR-02 Đăng nhập. Supports `?next=` and "Ghi nhớ đăng nhập". */
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "", remember: true });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
    setFailure(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const next = {};
    if (!form.email.trim()) next.email = "Nhập email của bạn.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Email chưa đúng định dạng.";
    if (!form.password) next.password = "Nhập mật khẩu.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const data = await login(form.email.trim(), form.password, { remember: form.remember });
      navigate(postLoginPath(data.user, params.get("next")), { replace: true });
    } catch (error) {
      const normalized = normalizeApiError(error);
      // Never reveal whether the email exists (brief §5.7).
      setFailure(
        normalized.code === "account_locked" || normalized.status === 0 || normalized.status >= 500
          ? normalized.message
          : "Email hoặc mật khẩu không đúng.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Đăng nhập"
      lead="Tiếp tục lộ trình học và các từ đang chờ ôn."
      footer={
        <>
          <div className={styles.or}>hoặc</div>
          <p>
            Chưa có tài khoản? <Link to={`/register${location.search}`}>Tạo tài khoản</Link>
          </p>
        </>
      }
    >
      {location.state?.resetSuccess && (
        <Callout tone="ok" live>
          Đã đặt lại mật khẩu. Đăng nhập bằng mật khẩu mới.
        </Callout>
      )}
      {failure && (
        <Callout tone="bad" live>
          {failure}
        </Callout>
      )}
      <form className={styles.form} onSubmit={submit} noValidate>
        <Input
          label="Email"
          type="email"
          value={form.email}
          onChange={set("email")}
          error={errors.email}
          autoComplete="email"
          autoFocus
        />
        <PasswordInput
          label="Mật khẩu"
          value={form.password}
          onChange={set("password")}
          error={errors.password}
          autoComplete="current-password"
        />
        <div className={styles.row}>
          <Checkbox label="Ghi nhớ đăng nhập trên thiết bị này" checked={form.remember} onChange={set("remember")} />
          <Link to="/forgot-password" className={styles.small}>
            Quên mật khẩu?
          </Link>
        </div>
        <Button type="submit" variant="primary" size="lg" block loading={busy}>
          Đăng nhập
        </Button>
      </form>
    </AuthLayout>
  );
}
