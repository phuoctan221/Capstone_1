import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, ListChecks } from "lucide-react";
import clsx from "clsx";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Pill from "../../components/ui/Pill";
import Callout from "../../components/ui/Callout";
import SegmentedControl from "../../components/ui/SegmentedControl";
import Logo from "../../components/layout/Logo";
import { CEFR_LABEL, CEFR_LEVELS, DOMAIN_META, DOMAIN_ORDER } from "../../components/learning/meta";
import { useAuth } from "../../auth/AuthProvider";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { completeOnboarding, updateProfile } from "../../services/authService";
import { normalizeApiError } from "../../lib/errors";
import styles from "./OnboardingPage.module.css";

const STEPS = ["Lĩnh vực", "Mục tiêu mỗi ngày", "Trình độ"];
const DOMAIN_SAMPLE = {
  general: "commute · grateful · negotiate",
  technology: "deploy · latency · repository",
  business: "invoice · revenue · stakeholder",
};
const DEFAULTS = { interests: ["general"], goal: 10, level: "A1" };

/** SCR-04 Onboarding: domains → daily goal → level (manual or placement test, Beta). */
export default function OnboardingPage() {
  useDocumentTitle("Thiết lập lộ trình");
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState([]);
  const [goal, setGoal] = useState(10);
  const [mode, setMode] = useState("manual");
  const [level, setLevel] = useState("A1");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const toggle = (id) => {
    setInterests((old) => (old.includes(id) ? old.filter((value) => value !== id) : [...old, id]));
    setError(null);
  };

  const finish = async (values) => {
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ daily_goal: values.goal });
      await completeOnboarding({ learning_level: values.level, interests: values.interests });
      if (values.placement) {
        const next = CEFR_LEVELS[Math.min(CEFR_LEVELS.indexOf(values.level) + 1, CEFR_LEVELS.length - 1)];
        navigate(
          `/assessments/${values.interests[0]}/${next.toLowerCase()}?placement=1&skip=1&domains=${encodeURIComponent(values.interests.join(","))}&return=/dashboard`,
          { replace: true },
        );
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setError(normalizeApiError(err).message);
      setSaving(false);
    }
  };

  const next = () => {
    if (step === 0 && !interests.length) {
      setError("Chọn ít nhất một lĩnh vực để tiếp tục.");
      return;
    }
    if (step < 2) setStep(step + 1);
    else finish({ interests, goal, level, placement: mode === "placement" });
  };

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <Logo to={null} subtitle="Học từ vựng thích ứng" />
        <Button variant="ghost" onClick={() => finish({ ...DEFAULTS })} disabled={saving}>
          Để sau
        </Button>
      </header>

      <main id="main-content" className={styles.main}>
        <ol className={styles.stepper} aria-label="Các bước thiết lập">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className={clsx(index < step && styles.done, index === step && styles.current)}
              aria-current={index === step ? "step" : undefined}
            >
              <span className={styles.stepNum}>{index < step ? <Icon as={Check} size={14} /> : index + 1}</span>
              {label}
            </li>
          ))}
        </ol>

        <section className={styles.card} aria-labelledby="step-title">
          {step === 0 && (
            <>
              <h1 id="step-title" className={styles.title}>
                Chào {user?.username || "bạn"}, bạn muốn học từ vựng cho lĩnh vực nào?
              </h1>
              <p className={styles.lead}>
                Chọn một hoặc nhiều lĩnh vực. Bạn có thể đổi lại trong Hồ sơ bất cứ lúc nào.
              </p>
              <div className={styles.domains} role="group" aria-label="Lĩnh vực">
                {DOMAIN_ORDER.map((id) => {
                  const meta = DOMAIN_META[id];
                  const on = interests.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={on}
                      className={clsx(styles.domain, on && styles.domainOn)}
                      onClick={() => toggle(id)}
                    >
                      <span className={clsx(styles.domainIcon, styles[`icon-${id}`])} aria-hidden="true">
                        <Icon as={meta.icon} size={22} />
                      </span>
                      <strong>{meta.label}</strong>
                      <span className={styles.sample} lang="en">
                        {DOMAIN_SAMPLE[id]}
                      </span>
                      {on && <Icon as={Check} className={styles.check} label="Đã chọn" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h1 id="step-title" className={styles.title}>
                Mỗi ngày bạn muốn học bao nhiêu từ?
              </h1>
              <p className={styles.lead}>Mục tiêu tính cả từ mới và từ ôn lại. 10 từ mất khoảng 7–10 phút.</p>
              <SegmentedControl
                label="Mục tiêu mỗi ngày"
                block
                value={goal}
                onChange={setGoal}
                options={[5, 10, 15, 20].map((value) => ({ value, label: `${value} từ` }))}
                className={styles.goal}
              />
              <p className={styles.hint}>
                {goal <= 5
                  ? "Nhẹ nhàng — phù hợp ngày bận."
                  : goal >= 20
                    ? "Tăng tốc — cần khoảng 15–20 phút mỗi ngày."
                    : "Cân bằng — được nhiều người chọn."}
              </p>
            </>
          )}

          {step === 2 && (
            <>
              <h1 id="step-title" className={styles.title}>
                Trình độ tiếng Anh hiện tại của bạn?
              </h1>
              <fieldset className={styles.modes}>
                <legend className="sr-only">Cách xác định trình độ</legend>
                {[
                  {
                    id: "manual",
                    icon: ListChecks,
                    title: "Tự chọn cấp độ",
                    text: "Chọn cấp CEFR bạn thấy phù hợp, bắt đầu học ngay.",
                  },
                  {
                    id: "placement",
                    icon: ClipboardCheck,
                    title: "Làm bài kiểm tra trình độ",
                    text: "20 câu. Đạt từ 85% thì lên cấp cao hơn cấp đã chọn.",
                    beta: true,
                  },
                ].map((option) => (
                  <label key={option.id} className={clsx(styles.mode, mode === option.id && styles.modeOn)}>
                    <input
                      type="radio"
                      name="level-mode"
                      checked={mode === option.id}
                      onChange={() => setMode(option.id)}
                    />
                    <Icon as={option.icon} />
                    <span>
                      <strong>
                        {option.title} {option.beta && <Pill tone="outline">Beta</Pill>}
                      </strong>
                      <span className={styles.modeText}>{option.text}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className={styles.levels} role="radiogroup" aria-label="Cấp độ CEFR">
                {CEFR_LEVELS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={level === value}
                    className={clsx(styles.level, level === value && styles.levelOn)}
                    onClick={() => setLevel(value)}
                  >
                    <b>{value}</b>
                    <span>{CEFR_LABEL[value]}</span>
                  </button>
                ))}
              </div>
              {mode === "placement" && (
                <Callout tone="info">
                  Bạn bắt đầu ở {level}. Sau khi hoàn tất, bài kiểm tra cấp{" "}
                  {CEFR_LEVELS[Math.min(CEFR_LEVELS.indexOf(level) + 1, 5)]} sẽ mở ngay. Bài kiểm tra là tính năng mở
                  rộng, không thay đổi điểm Mastery hay lịch ôn.
                </Callout>
              )}
            </>
          )}

          {error && (
            <Callout tone="bad" live>
              {error}
            </Callout>
          )}

          <div className={styles.footer}>
            {step > 0 ? (
              <Button
                variant="ghost"
                iconLeft={<Icon as={ArrowLeft} />}
                onClick={() => setStep(step - 1)}
                disabled={saving}
              >
                Quay lại
              </Button>
            ) : (
              <span />
            )}
            <Button
              variant="primary"
              size="lg"
              iconRight={step < 2 ? <Icon as={ArrowRight} /> : null}
              onClick={next}
              loading={saving}
            >
              {step < 2 ? "Tiếp tục" : mode === "placement" ? "Hoàn tất và làm bài kiểm tra" : "Bắt đầu học"}
            </Button>
          </div>
        </section>
        <p className={styles.skipNote}>“Để sau” dùng mặc định: Tiếng Anh tổng quát, 10 từ mỗi ngày, cấp A1.</p>
      </main>
    </div>
  );
}
