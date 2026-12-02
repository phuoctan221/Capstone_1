import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import clsx from "clsx";
import Input, { PasswordInput } from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Callout from "../../components/ui/Callout";
import { confirmPasswordReset, requestPasswordReset, verifyPasswordReset } from "../../services/authService";
import { normalizeApiError } from "../../lib/errors";
import AuthLayout from "./AuthLayout";
import { passwordProblems } from "./passwordPolicy";
import styles from "./forms.module.css";

const STEPS = ["Nhập email", "Nhập mã xác minh", "Đặt mật khẩu mới"];

/** Password reset by e-mail OTP (3 steps, existing backend flow). */
export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ email: "", otp: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (key) => (event) => {
    setForm((old) => ({ ...old, [key]: event.target.value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
    setFailure(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const next = {};
    if (step === 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Email chưa đúng định dạng.";
    if (step === 1 && !/^\d{6}$/.test(form.otp.trim())) next.otp = "Mã gồm 6 chữ số trong email.";
    if (step === 2) {
      const problem = passwordProblems(form.password);
      if (problem) next.password = problem;
      if (form.confirm !== form.password) next.confirm = "Mật khẩu nhập lại chưa khớp.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      if (step === 0) {
        await requestPasswordReset(form.email.trim());
        setMessage("Nếu email đã đăng ký, mã xác minh đã được gửi. Kiểm tra cả thư rác.");
        setStep(1);
      } else if (step === 1) {
        await verifyPasswordReset(form.email.trim(), form.otp.trim());
        setMessage(null);
        setStep(2);
      } else {
        await confirmPasswordReset(form.email.trim(), form.otp.trim(), form.password);
        navigate("/login", { replace: true, state: { resetSuccess: true } });
      }
    } catch (error) {
      setFailure(normalizeApiError(error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Khôi phục mật khẩu"
      lead={STEPS[step]}
      footer={
        <p>
          <Link to="/login">Quay lại đăng nhập</Link>
        </p>
      }
    >
      <ol className={styles.steps} aria-label={`Bước ${step + 1} trên 3`}>
        {STEPS.map((label, index) => (
          <li key={label} className={clsx(index <= step && styles.stepOn)}>
            <span className="sr-only">
              {label}
              {index === step ? " (đang thực hiện)" : ""}
            </span>
          </li>
        ))}
      </ol>
      {message && (
        <Callout tone="info" live>
          {message}
        </Callout>
      )}
      {failure && (
        <Callout tone="bad" live>
          {failure}
        </Callout>
      )}
      <form className={styles.form} onSubmit={submit} noValidate>
        {step === 0 && (
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={set("email")}
            error={errors.email}
            autoComplete="email"
            autoFocus
          />
        )}
        {step === 1 && (
          <Input
            label="Mã xác minh"
            value={form.otp}
            onChange={set("otp")}
            error={errors.otp}
            inputMode="numeric"
            maxLength={6}
            autoComplete="one-time-code"
            help={!errors.otp ? `Đã gửi tới ${form.email.trim()}. Mã dùng được một lần.` : null}
            autoFocus
          />
        )}
        {step === 2 && (
          <>
            <PasswordInput
              label="Mật khẩu mới"
              value={form.password}
              onChange={set("password")}
              error={errors.password}
              help={!errors.password ? "Ít nhất 8 ký tự, gồm cả chữ và số." : null}
              autoComplete="new-password"
              autoFocus
            />
            <PasswordInput
              label="Nhập lại mật khẩu"
              value={form.confirm}
              onChange={set("confirm")}
              error={errors.confirm}
              autoComplete="new-password"
            />
          </>
        )}
        <Button type="submit" variant="primary" size="lg" block loading={busy}>
          {step === 2 ? "Đặt lại mật khẩu" : "Tiếp tục"}
        </Button>
      </form>
    </AuthLayout>
  );
}
