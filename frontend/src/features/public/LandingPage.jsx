import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import clsx from "clsx";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import { CefrBadge } from "../../components/ui/Pill";
import Logo from "../../components/layout/Logo";
import SkillStrip from "../../components/learning/SkillStrip";
import DomainPill from "../../components/learning/DomainPill";
import { DOMAIN_ORDER, SKILL_META, SKILL_ORDER } from "../../components/learning/meta";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import styles from "./LandingPage.module.css";

const SKILL_TEXT = {
  meaning: {
    text: "Chọn đúng nghĩa trong bốn đáp án. Đo việc bạn nhận ra và hiểu từ.",
    sample: ["deploy", "triển khai phần mềm lên máy chủ"],
  },
  spelling: {
    text: "Nhìn nghĩa, gõ lại từ tiếng Anh. Lỗi gần đúng như “latancy” được ghi nhận là lỗi chính tả.",
    sample: ["độ trễ", "latency"],
  },
  context: {
    text: "Điền từ phù hợp vào câu. Đo việc bạn biết dùng từ đúng chỗ.",
    sample: ["We need to reduce the ____ of the API.", null],
  },
};
const STEPS = [
  [
    "Chọn lĩnh vực và cấp độ",
    "Tổng quát, CNTT hoặc Thương mại, từ A1 đến C2. Có bài kiểm tra trình độ nếu bạn chưa chắc.",
  ],
  ["Làm bài theo phiên ngắn", "Hệ thống ưu tiên dạng bài của kỹ năng bạn đang yếu nhất."],
  ["Xem phản hồi ngay", "Đáp án đúng, kỹ năng vừa được đo, điểm thay đổi và thời điểm ôn lại."],
  ["Ôn đúng lúc sắp quên", "FSRS tính ngày ôn cho từng từ để giữ khả năng nhớ khoảng 90%."],
];
const DOMAIN_WORDS = {
  general: "reluctant · commute · grateful · negotiate · resilient",
  technology: "repository · latency · deploy · encryption · scalability",
  business: "revenue · stakeholder · invoice · forecast · margin",
};

/** Illustrative forgetting curve: memory decays, each review resets it near the top. */
function RetentionCurve() {
  return (
    <svg
      viewBox="0 0 520 130"
      className={styles.curve}
      role="img"
      aria-label="Minh họa: khả năng nhớ giảm dần và được kéo lên mỗi lần ôn đúng lúc"
    >
      <line x1="0" y1="20" x2="520" y2="20" stroke="var(--line-2)" strokeDasharray="3 4" />
      <text x="500" y="14" className={styles.curveText}>
        90%
      </text>
      <path
        d="M0,20 C60,40 100,80 160,100 L160,22 C220,32 260,48 320,56 L320,22 C380,26 430,32 490,36 L490,22 L520,24"
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2"
      />
      {[160, 320, 490].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={22} r="5" fill="var(--marigold)" stroke="var(--surface)" strokeWidth="2" />
          <text x={x} y={124} textAnchor="middle" className={styles.curveText}>
            Ôn lần {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** SCR-01 Trang giới thiệu (guests). Signed-in users are redirected before this renders. */
export default function LandingPage() {
  useDocumentTitle("Học từ vựng theo ba kỹ năng");
  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <div className={styles.navInner}>
          <Logo to="/" subtitle="Học từ vựng thích ứng" />
          <nav aria-label="Trang giới thiệu" className={styles.links}>
            <a href="#cach-hoat-dong">Cách hoạt động</a>
            <a href="#ba-ky-nang">Ba kỹ năng</a>
            <a href="#linh-vuc">Lĩnh vực</a>
          </nav>
          <div className={styles.actions}>
            <Button variant="ghost" to="/login">
              Đăng nhập
            </Button>
            <Button variant="primary" to="/register">
              Tạo tài khoản miễn phí
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content">
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <h1>Hiểu nghĩa nhưng vẫn viết sai? SmartVocab chỉ ra đúng kỹ năng bạn đang yếu.</h1>
            <p className={styles.lead}>
              Mỗi từ được theo dõi riêng ba kỹ năng: nghĩa, chính tả và cách dùng trong ngữ cảnh. Thuật toán FSRS nhắc
              bạn ôn đúng lúc sắp quên, cho từ vựng tổng quát, công nghệ thông tin và thương mại.
            </p>
            <div className={styles.cta}>
              <Button variant="primary" size="lg" to="/register" iconRight={<Icon as={ArrowRight} />}>
                Bắt đầu học
              </Button>
              <Button size="lg" href="#cach-hoat-dong">
                Xem cách hoạt động
              </Button>
            </div>
            <p className={styles.small}>
              Dành cho sinh viên và người đi làm · Không cần cài đặt, dùng trên trình duyệt
            </p>
          </div>

          <figure className={styles.specimen} aria-label="Ví dụ thẻ từ trong SmartVocab">
            <div className={styles.specimenTop}>
              <span className={styles.badges}>
                <CefrBadge level="B2" />
                <DomainPill domain="technology" full />
              </span>
              <span className={styles.small}>Ví dụ thẻ từ</span>
            </div>
            <div className={styles.word} lang="en">
              latency
            </div>
            <div className={styles.wordMeta}>
              <span>/ˈleɪtənsi/</span>
              <em>noun</em>
            </div>
            <p className={styles.wordMeaning}>độ trễ — khoảng thời gian chờ từ lúc gửi yêu cầu đến khi nhận phản hồi</p>
            <SkillStrip mastery={{ meaning: 86, spelling: 22, context: 64 }} highlight="spelling" size="md" />
            <div className={styles.curveCard}>
              <div className={styles.curveHead}>
                <strong>Khả năng nhớ theo thời gian</strong>
                <span>Ôn tiếp khi gần chạm ngưỡng</span>
              </div>
              <RetentionCurve />
            </div>
          </figure>
        </section>

        <section id="ba-ky-nang" className={clsx(styles.band, styles.alt)}>
          <div className={styles.inner}>
            <h2>Ba kỹ năng, ba con số riêng cho từng từ</h2>
            <p className={styles.lead}>
              Một câu trả lời đúng hay sai chưa đủ để biết bạn yếu ở đâu. Mỗi dạng bài chỉ đo một kỹ năng, nên điểm của
              kỹ năng này không làm thay đổi hai kỹ năng còn lại.
            </p>
            <div className={styles.skills}>
              {SKILL_ORDER.map((skill) => (
                <article key={skill} className={clsx(styles.skill, styles[skill])}>
                  <h3>
                    <span className={styles.dot} aria-hidden="true" />
                    {SKILL_META[skill].label}
                  </h3>
                  <p>{SKILL_TEXT[skill].text}</p>
                  <p className={styles.sample} lang="en">
                    {SKILL_TEXT[skill].sample[1] ? (
                      <>
                        <b>{SKILL_TEXT[skill].sample[0]}</b> → {SKILL_TEXT[skill].sample[1]}
                      </>
                    ) : (
                      SKILL_TEXT[skill].sample[0]
                    )}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="cach-hoat-dong" className={styles.band}>
          <div className={styles.inner}>
            <h2>Một vòng học mỗi ngày</h2>
            <ol className={styles.steps}>
              {STEPS.map(([title, text], index) => (
                <li key={title}>
                  <span className={styles.stepNum}>{index + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="linh-vuc" className={clsx(styles.band, styles.alt)}>
          <div className={styles.inner}>
            <h2>Từ vựng cho việc bạn đang làm</h2>
            <div className={styles.domains}>
              {DOMAIN_ORDER.map((id) => (
                <article key={id} className={styles.domain}>
                  <DomainPill domain={id} full />
                  <p lang="en">{DOMAIN_WORDS[id]}</p>
                </article>
              ))}
            </div>
            <div className={styles.cta}>
              <Button variant="primary" size="lg" to="/register">
                Tạo tài khoản miễn phí
              </Button>
              <Link to="/login" className={styles.loginLink}>
                Đã có tài khoản? Đăng nhập
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.inner}>
          <div>
            <strong>SmartVocab AI</strong>
            <p>Đồ án Capstone C1SE.97 · Đại học Duy Tân · 2026</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
