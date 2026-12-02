import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ImageUp, ShieldAlert } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Input, { PasswordInput } from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Checkbox from "../../components/ui/Checkbox";
import SegmentedControl from "../../components/ui/SegmentedControl";
import Callout from "../../components/ui/Callout";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Avatar from "../../components/ui/Avatar";
import { useToast } from "../../components/ui/Toast";
import { CEFR_LABEL, CEFR_LEVELS, DOMAIN_META, DOMAIN_ORDER } from "../../components/learning/meta";
import { useAuth } from "../../auth/AuthProvider";
import { changePassword, updateProfile, uploadAvatar } from "../../services/authService";
import { normalizeApiError } from "../../lib/errors";
import { passwordProblems } from "../public/passwordPolicy";
import styles from "./ProfilePage.module.css";

const SECTIONS = [
  { id: "info", label: "Thông tin cá nhân" },
  { id: "goals", label: "Mục tiêu học tập" },
  { id: "password", label: "Đổi mật khẩu" },
  { id: "danger", label: "Dữ liệu tài khoản" },
];
const MAX_AVATAR = 2 * 1024 * 1024;

function InfoSection({ user }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [name, setName] = useState(user?.username || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => setName(user?.username || ""), [user?.username]);

  const save = async (event) => {
    event.preventDefault();
    const value = name.trim();
    if (value.length < 3 || value.length > 30) {
      setError("Tên hiển thị cần từ 3 đến 30 ký tự.");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ username: value });
      toast.show({ tone: "ok", message: "Đã lưu thay đổi" });
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const pickAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      toast.show({ tone: "bad", message: "Ảnh đại diện phải là tệp PNG hoặc JPG." });
      return;
    }
    if (file.size > MAX_AVATAR) {
      toast.show({ tone: "bad", message: "Ảnh lớn hơn 2 MB. Chọn ảnh nhỏ hơn." });
      return;
    }
    setUploading(true);
    try {
      await uploadAvatar(file);
      toast.show({ tone: "ok", message: "Đã cập nhật ảnh đại diện" });
    } catch (err) {
      toast.show({ tone: "bad", message: normalizeApiError(err).message });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card id="info" aria-labelledby="info-title">
      <CardHeader id="info-title" title="Thông tin cá nhân" />
      <form className={styles.form} onSubmit={save} noValidate>
        <div className={styles.avatarRow}>
          <Avatar user={user} size="lg" />
          <div className={styles.avatarText}>
            <Button
              size="sm"
              iconLeft={<Icon as={ImageUp} size={16} />}
              onClick={() => fileRef.current?.click()}
              loading={uploading}
            >
              Đổi ảnh đại diện
            </Button>
            <span className={styles.muted}>PNG hoặc JPG, tối đa 2 MB.</span>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={pickAvatar} />
          </div>
        </div>
        <div className={styles.grid2}>
          <Input
            label="Tên hiển thị"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            error={error}
            help="3–30 ký tự."
            maxLength={30}
            autoComplete="nickname"
          />
          <Input label="Email" value={user?.email || ""} readOnly help="Email dùng để đăng nhập, không đổi được." />
        </div>
        <div className={styles.actions}>
          <Button type="submit" variant="primary" loading={saving} disabled={name.trim() === (user?.username || "")}>
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </Card>
  );
}

function GoalsSection({ user }) {
  const toast = useToast();
  const navigate = useNavigate();
  const initial = () => ({
    interests: (user?.interests || []).filter((id) => DOMAIN_META[id]),
    daily_goal: user?.daily_goal || 10,
    daily_new_limit: user?.daily_new_limit || 10,
    daily_review_limit: user?.daily_review_limit || 30,
    learning_level: user?.learning_level || "A1",
  });
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [levelUp, setLevelUp] = useState(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setForm(initial()), [user]);

  const current = user?.learning_level;
  const set = (key, value) => {
    setForm((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
  };

  const chooseLevel = (value) => {
    if (current && CEFR_LEVELS.indexOf(value) > CEFR_LEVELS.indexOf(current)) setLevelUp(value);
    else set("learning_level", value);
  };

  const save = async (event) => {
    event.preventDefault();
    const next = {};
    if (!form.interests.length) next.interests = "Chọn ít nhất một lĩnh vực.";
    const newLimit = Number(form.daily_new_limit);
    const reviewLimit = Number(form.daily_review_limit);
    if (!Number.isInteger(newLimit) || newLimit < 1 || newLimit > 100) next.daily_new_limit = "Nhập số từ 1 đến 100.";
    if (!Number.isInteger(reviewLimit) || reviewLimit < 1 || reviewLimit > 200)
      next.daily_review_limit = "Nhập số từ 1 đến 200.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await updateProfile({
        interests: form.interests,
        daily_goal: Number(form.daily_goal),
        daily_new_limit: newLimit,
        daily_review_limit: reviewLimit,
        learning_level: form.learning_level,
      });
      toast.show({ tone: "ok", message: "Đã lưu thay đổi" });
    } catch (err) {
      toast.show({ tone: "bad", title: "Chưa lưu được mục tiêu", message: normalizeApiError(err).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card id="goals" aria-labelledby="goals-title">
      <CardHeader id="goals-title" title="Mục tiêu học tập" />
      <form className={styles.form} onSubmit={save} noValidate>
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Lĩnh vực quan tâm</legend>
          <div className={styles.domains}>
            {DOMAIN_ORDER.map((id) => (
              <Checkbox
                key={id}
                label={DOMAIN_META[id].label}
                checked={form.interests.includes(id)}
                onChange={(event) =>
                  set(
                    "interests",
                    event.target.checked ? [...form.interests, id] : form.interests.filter((value) => value !== id),
                  )
                }
              />
            ))}
          </div>
          {errors.interests && (
            <p className={styles.error} role="alert">
              {errors.interests}
            </p>
          )}
        </fieldset>
        <div className={styles.field}>
          <span className={styles.legend}>Mục tiêu mỗi ngày</span>
          <SegmentedControl
            label="Mục tiêu mỗi ngày"
            value={Number(form.daily_goal)}
            onChange={(value) => set("daily_goal", value)}
            options={[5, 10, 15, 20].map((value) => ({ value, label: `${value} từ` }))}
          />
        </div>
        <div className={styles.grid3}>
          <Input
            label="Từ mới mỗi ngày"
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            value={form.daily_new_limit}
            onChange={(event) => set("daily_new_limit", event.target.value)}
            error={errors.daily_new_limit}
          />
          <Input
            label="Giới hạn ôn mỗi ngày"
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            value={form.daily_review_limit}
            onChange={(event) => set("daily_review_limit", event.target.value)}
            error={errors.daily_review_limit}
          />
          <Select
            label="Trình độ hiện tại"
            value={form.learning_level}
            onChange={(event) => chooseLevel(event.target.value)}
            options={CEFR_LEVELS.map((value) => ({ value, label: `${value} · ${CEFR_LABEL[value]}` }))}
            help="Lên cấp cao hơn cần đạt bài kiểm tra trình độ."
          />
        </div>
        <div className={styles.actions}>
          <Button type="submit" variant="primary" loading={saving}>
            Lưu thay đổi
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={Boolean(levelUp)}
        tone="primary"
        title={`Làm bài kiểm tra để lên ${levelUp}?`}
        description={`Bạn cần đúng tối thiểu 85% câu hỏi trong các lĩnh vực đã chọn để chuyển trình độ sang ${levelUp}.`}
        confirmLabel="Làm bài kiểm tra"
        cancelLabel="Để sau"
        onCancel={() => setLevelUp(null)}
        onConfirm={() => {
          const interests = form.interests.length ? form.interests : ["general"];
          navigate(
            `/assessments/${interests[0]}/${levelUp.toLowerCase()}?placement=1&skip=1&domains=${encodeURIComponent(interests.join(","))}&return=/profile`,
          );
        }}
      />
    </Card>
  );
}

function PasswordSection() {
  const toast = useToast();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (key) => (event) => {
    setForm((old) => ({ ...old, [key]: event.target.value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
  };

  const save = async (event) => {
    event.preventDefault();
    const next = {};
    if (!form.current) next.current = "Nhập mật khẩu hiện tại.";
    const problems = passwordProblems(form.next);
    if (problems) next.next = problems;
    if (form.confirm !== form.next) next.confirm = "Mật khẩu nhập lại chưa khớp.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await changePassword({ current_password: form.current, new_password: form.next });
      setForm({ current: "", next: "", confirm: "" });
      toast.show({ tone: "ok", message: "Đã đổi mật khẩu. Các thiết bị khác cần đăng nhập lại." });
    } catch (err) {
      const message = normalizeApiError(err).message;
      setErrors(/hiện tại/i.test(message) ? { current: message } : { next: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card id="password" aria-labelledby="password-title">
      <CardHeader id="password-title" title="Đổi mật khẩu" />
      <form className={styles.form} onSubmit={save} noValidate>
        <div className={styles.grid3}>
          <PasswordInput
            label="Mật khẩu hiện tại"
            value={form.current}
            onChange={set("current")}
            error={errors.current}
            autoComplete="current-password"
          />
          <PasswordInput
            label="Mật khẩu mới"
            value={form.next}
            onChange={set("next")}
            error={errors.next}
            help={!errors.next ? "Ít nhất 8 ký tự, gồm cả chữ và số." : null}
            autoComplete="new-password"
          />
          <PasswordInput
            label="Nhập lại mật khẩu mới"
            value={form.confirm}
            onChange={set("confirm")}
            error={errors.confirm}
            autoComplete="new-password"
          />
        </div>
        <div className={styles.actions}>
          <Button type="submit" variant="primary" loading={saving}>
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** SCR-21 Hồ sơ. */
export default function ProfilePage() {
  const { user } = useAuth();
  const [active, setActive] = useState("info");

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <div className={styles.page}>
      <PageHeader title="Hồ sơ" lead="Thông tin tài khoản, mục tiêu học tập và bảo mật." />
      <div className={styles.layout}>
        <nav className={styles.nav} aria-label="Các phần của hồ sơ">
          <ul>
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  aria-current={active === section.id ? "true" : undefined}
                  className={active === section.id ? styles.navOn : undefined}
                  onClick={() => setActive(section.id)}
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.sections}>
          <InfoSection user={user} />
          <GoalsSection user={user} />
          <PasswordSection />
          <Card id="danger" aria-labelledby="danger-title" tone="warn">
            <CardHeader id="danger-title" title="Dữ liệu tài khoản" />
            <Callout tone="bad" icon={ShieldAlert} title="Yêu cầu xóa dữ liệu">
              Xóa tài khoản sẽ xóa vĩnh viễn tiến độ, lịch ôn và lịch sử học của bạn. Hiện ứng dụng chưa nhận yêu cầu
              này trực tuyến; hãy liên hệ quản trị viên để được hỗ trợ.
            </Callout>
            <div className={styles.actions}>
              <Button variant="dangerOutline" disabled title="Chưa có chức năng gửi yêu cầu trực tuyến">
                Yêu cầu xóa dữ liệu
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
