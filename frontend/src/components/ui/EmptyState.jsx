import clsx from "clsx";
import Icon from "./Icon";
import styles from "./EmptyState.module.css";

/**
 * Centered message that invites the next action (brief §5.8).
 *
 * @param {object} props
 * @param {import('react').ComponentType<any>} [props.icon] Lucide icon component.
 * @param {'brand'|'neutral'|'danger'} [props.tone='brand'] Colour of the icon tile.
 * @param {import('react').ReactNode} props.title
 * @param {import('react').ReactNode} [props.description]
 * @param {'h1'|'h2'|'h3'} [props.headingLevel='h2']
 * @param {import('react').ReactNode} [props.children] Actions (buttons/links).
 */
export default function EmptyState({
  icon,
  tone = "brand",
  title,
  description,
  headingLevel = "h2",
  className,
  children,
}) {
  const Heading = headingLevel;
  return (
    <div className={clsx(styles.empty, className)}>
      {icon && (
        <span className={clsx(styles.art, styles[tone])}>
          <Icon as={icon} size={28} />
        </span>
      )}
      <Heading className={styles.title}>{title}</Heading>
      {description && <p className={styles.description}>{description}</p>}
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
