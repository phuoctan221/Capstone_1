import Logo from "../../components/layout/Logo";
import { CefrBadge } from "../../components/ui/Pill";
import { SKILL_META, SKILL_ORDER } from "../../components/learning/meta";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import styles from "./AuthLayout.module.css";

// Illustrative dictionary card on the brand panel (not user data).
const SPECIMEN = {
  word: "algorithm",
  ipa: "/ˈælɡərɪðəm/",
  pos: "noun",
  level: "B2",
  meaning: "thuật toán — tập hợp các bước xác định để giải quyết một vấn đề",
  mastery: { meaning: 90, spelling: 58, context: 74 },
};
const LIGHT = { meaning: "#A99FF0", spelling: "#F0B36F", context: "#7FD3DE" };

/**
 * Split layout for sign-in / sign-up / password reset (SCR-02, SCR-03):
 * brand panel with a dictionary entry on the left, the form on the right.
 * @param {{ title: string, lead?: string, children: any, footer?: any }} props
 */
export default function AuthLayout({ title, lead, footer, children }) {
  useDocumentTitle(title);
  return (
    <div className={styles.auth}>
      <aside className={styles.art}>
        <Logo to="/" subtitle="Học từ vựng thích ứng" inverted />
        <div className={styles.entry} aria-hidden="true">
          <div className={styles.hw} lang="en">
            {SPECIMEN.word}
          </div>
          <div className={styles.meta}>
            <span>{SPECIMEN.ipa}</span>
            <em>{SPECIMEN.pos}</em>
            <CefrBadge level={SPECIMEN.level} className={styles.cefr} />
          </div>
          <p className={styles.meaning}>{SPECIMEN.meaning}</p>
          <ul className={styles.skills}>
            {SKILL_ORDER.map((skill) => (
              <li key={skill}>
                <span>{SKILL_META[skill].label}</span>
                <span className={styles.bar}>
                  <i style={{ width: `${SPECIMEN.mastery[skill]}%`, background: LIGHT[skill] }} />
                </span>
                <b>{SPECIMEN.mastery[skill]}</b>
              </li>
            ))}
          </ul>
        </div>
        <p className={styles.note} aria-hidden="true">
          Mỗi từ có điểm riêng cho Nghĩa, Chính tả và Ngữ cảnh · lịch ôn FSRS 90%
        </p>
      </aside>
      <main id="main-content" className={styles.formSide}>
        <div className={styles.mobileLogo}>
          <Logo to="/" subtitle="Học từ vựng thích ứng" />
        </div>
        <div className={styles.form}>
          <header className={styles.head}>
            <h1 className={styles.title}>{title}</h1>
            {lead && <p className={styles.lead}>{lead}</p>}
          </header>
          {children}
          {footer && <div className={styles.footer}>{footer}</div>}
        </div>
      </main>
    </div>
  );
}
