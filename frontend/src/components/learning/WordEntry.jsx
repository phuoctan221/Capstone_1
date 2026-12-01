import { Link } from "react-router-dom";
import clsx from "clsx";
import Pill, { CefrBadge } from "../ui/Pill";
import DomainPill from "./DomainPill";
import SkillStrip from "./SkillStrip";
import { WORD_STATUS } from "./meta";
import styles from "./WordEntry.module.css";

/**
 * One dictionary entry: headword (Lora), IPA, part of speech (italic), CEFR,
 * domain pills, status pill, Vietnamese meaning and optional SkillStrip.
 *
 * @param {object} props
 * @param {string} props.word
 * @param {string} [props.ipa]
 * @param {string} [props.pos]
 * @param {string} [props.level]
 * @param {string[]} [props.domains]
 * @param {'new'|'learning'|'due'|'mastered'} [props.status]
 * @param {string} [props.meaning]
 * @param {object} [props.mastery] Shows the SkillStrip when given.
 * @param {string} [props.to] Makes the headword a link (the whole row is clickable).
 * @param {'h2'|'h3'} [props.headingLevel='h3']
 * @param {any} [props.aside] Replaces the SkillStrip on the right.
 */
export default function WordEntry({
  word,
  ipa,
  pos,
  level,
  domains = [],
  status,
  meaning,
  mastery,
  to,
  headingLevel = "h3",
  aside,
  className,
}) {
  const Heading = headingLevel;
  const statusMeta = status ? WORD_STATUS[status] : null;
  return (
    <article className={clsx(styles.entry, to && styles.linked, className)}>
      <div className={styles.main}>
        <Heading className={styles.headword}>
          {to ? (
            <Link to={to} className={styles.link}>
              {word}
            </Link>
          ) : (
            word
          )}
        </Heading>
        <div className={styles.meta}>
          {ipa && <span className={styles.ipa}>{ipa}</span>}
          {pos && <span className={styles.pos}>{pos}</span>}
          <CefrBadge level={level} />
          {domains.map((domain) => (
            <DomainPill key={domain} domain={domain} />
          ))}
          {statusMeta && <Pill tone={statusMeta.tone}>{statusMeta.label}</Pill>}
        </div>
        {meaning && <p className={styles.meaning}>{meaning}</p>}
      </div>
      {(aside || mastery) && <div className={styles.aside}>{aside || <SkillStrip mastery={mastery} />}</div>}
    </article>
  );
}
