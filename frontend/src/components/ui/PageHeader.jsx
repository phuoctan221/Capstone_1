import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import clsx from "clsx";
import Icon from "./Icon";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import styles from "./PageHeader.module.css";

/**
 * Page title (Lora 28/1.2), lead text, optional breadcrumb and actions.
 * Also sets `document.title` (pass `documentTitle` to override).
 *
 * @param {object} props
 * @param {any} props.title
 * @param {any} [props.lead]
 * @param {Array<{label: string, to?: string}>} [props.crumbs]
 * @param {any} [props.actions]
 * @param {any} [props.meta] Small row above the title (pills, badges).
 * @param {string} [props.documentTitle]
 */
export default function PageHeader({ title, lead, crumbs, actions, meta, documentTitle, className }) {
  useDocumentTitle(documentTitle ?? (typeof title === "string" ? title : undefined));
  return (
    <header className={clsx(styles.header, className)}>
      <div className={styles.text}>
        {crumbs?.length > 0 && (
          <nav aria-label="Đường dẫn" className={styles.crumbs}>
            <ol>
              {crumbs.map((crumb, index) => (
                <Fragment key={`${crumb.label}-${index}`}>
                  <li>
                    {crumb.to && index < crumbs.length - 1 ? (
                      <Link to={crumb.to}>{crumb.label}</Link>
                    ) : (
                      <span aria-current={index === crumbs.length - 1 ? "page" : undefined}>{crumb.label}</span>
                    )}
                  </li>
                  {index < crumbs.length - 1 && (
                    <li aria-hidden="true" className={styles.sep}>
                      <Icon as={ChevronRight} size={14} />
                    </li>
                  )}
                </Fragment>
              ))}
            </ol>
          </nav>
        )}
        {meta && <div className={styles.meta}>{meta}</div>}
        <h1 className={styles.title}>{title}</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}
