import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import clsx from "clsx";
import Input, { PasswordInput } from "../../components/ui/Input";
import Checkbox from "../../components/ui/Checkbox";
import Button from "../../components/ui/Button";
import Callout from "../../components/ui/Callout";
import { useAuth } from "../../auth/AuthProvider";
import { normalizeApiError } from "../../lib/errors";
import AuthLayout from "./AuthLayout";
import { STRENGTH_LABEL, passwordProblems, passwordStrength } from "./passwordPolicy";
import styles from "./forms.module.css";

/** SCR-03 Tạo tài khoản. */
export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "", consent: false });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
    setFailure(null);
  };

  const strength = passwordStrength(form.password);

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const next = {};
    const name = form.username.trim();
    if (name.length < 3 || name.length > 30) next.username = "Tên hiển thị cần từ 3 đến 30 ký tự.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Email chưa đúng định dạng, ví dụ ten@truong.edu.vn.";
    const problem = passwordProblems(form.password);
    if (problem) next.password = problem;
    if (form.confirm !== form.password || !form.confirm) next.confirm = "Mật khẩu nhập lại chưa khớp.";
    if (!form.consent) next.consent = "Bạn cần đồng ý để tạo tài khoản.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await register(name, form.email.trim(), form.password);
      navigate("/onboarding", { replace: true });
    } catch (error) {
      const normalized = normalizeApiError(error);
      if (normalized.code === "email_taken") {
        setErrors({
          email: (
            <>
              Email này đã có tài khoản. <Link to="/login">Đăng nhập</Link> hoặc dùng email khác.
            </>
          ),
        });
      } else {
        setFailure(normalized.message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Tạo tài khoản"
      lead="Miễn phí. Chỉ mất một phút để bắt đầu lộ trình đầu tiên."
      footer={
        <p>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
      }
    >
      {failure && (
        <Callout tone="bad" live>
          {failure}
        </Callout>
      )}
      <form className={styles.form} onSubmit={submit} noValidate>
        <Input
          label="Tên hiển thị"
          value={form.username}
          onChange={set("username")}
          error={errors.username}
          help={!errors.username ? "3–30 ký tự, hiển thị trên trang của bạn." : null}
          maxLength={30}
          autoComplete="nickname"
          autoFocus
        />
        <Input
          label="Email"
          type="email"
          value={form.email}
          onChange={set("email")}
          error={errors.email}
          autoComplete="email"
        />
        <PasswordInput
          label="Mật khẩu"
          value={form.password}
          onChange={set("password")}
          error={errors.password}
          help={!errors.password ? "Ít nhất 8 ký tự, gồm cả chữ và số." : null}
          autoComplete="new-password"
        />
        {form.password && (
          <div className={styles.strength} aria-live="polite">
            <div className={styles.segments} aria-hidden="true">
              {[1, 2, 3, 4].map((step) => (
                <i key={step} className={clsx(strength >= step && styles[`on${strength}`])} />
              ))}
            </div>
            <span className={styles.strengthText}>Độ mạnh: {STRENGTH_LABEL[strength]}</span>
          </div>
        )}
        <PasswordInput
          label="Nhập lại mật khẩu"
          value={form.confirm}
          onChange={set("confirm")}
          error={errors.confirm}
          autoComplete="new-password"
        />
        <Checkbox
          label="Tôi đồng ý cho SmartVocab lưu tiến độ học để cá nhân hóa lịch ôn tập."
          checked={form.consent}
          onChange={set("consent")}
          error={errors.consent}
        />
        <Button type="submit" variant="primary" size="lg" block loading={busy}>
          Tạo tài khoản
        </Button>
      </form>
    </AuthLayout>
  );
}
