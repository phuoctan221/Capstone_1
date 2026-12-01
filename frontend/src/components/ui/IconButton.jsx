import { forwardRef } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import styles from "./IconButton.module.css";

/**
 * Square icon-only button (38×38, or 32×32 with size="sm").
 *
 * @param {object} props
 * @param {string} props.label Required accessible name (aria-label) and tooltip.
 * @param {import('react').ReactNode} props.children The icon.
 * @param {'outline'|'ghost'} [props.variant='outline']
 * @param {'sm'|'md'} [props.size='md']
 * @param {string} [props.to] Render a router link instead of a button.
 */
const IconButton = forwardRef(function IconButton(
  { label, children, variant = "outline", size = "md", to, className, type = "button", ...rest },
  ref,
) {
  if (!label && import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.warn("IconButton requires a `label` for screen readers.");
  }
  const classes = clsx(styles.iconButton, styles[variant], styles[size], className);
  if (to !== undefined) {
    return (
      <Link ref={ref} to={to} className={classes} aria-label={label} title={label} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <button ref={ref} type={type} className={classes} aria-label={label} title={label} {...rest}>
      {children}
    </button>
  );
});

export default IconButton;
