import { forwardRef } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import Spinner from "./Spinner";
import styles from "./Button.module.css";

/**
 * Button (or link styled as a button).
 *
 * @param {object} props
 * @param {'primary'|'secondary'|'ghost'|'danger'|'dangerOutline'} [props.variant='secondary']
 *   Use at most one `primary` per view.
 * @param {'sm'|'md'|'lg'} [props.size='md'] Heights 32 / 40 / 48 px.
 * @param {boolean} [props.loading] Shows a spinner, keeps the button width, disables it.
 * @param {import('react').ReactNode} [props.iconLeft]
 * @param {import('react').ReactNode} [props.iconRight]
 * @param {boolean} [props.block] Full width.
 * @param {string} [props.to] Render a React Router `<Link>`.
 * @param {string} [props.href] Render a plain `<a>` (external/download).
 * @param {'button'|'submit'|'reset'} [props.type='button']
 */
const Button = forwardRef(function Button(
  {
    variant = "secondary",
    size = "md",
    loading = false,
    iconLeft,
    iconRight,
    block = false,
    to,
    href,
    type = "button",
    disabled,
    className,
    children,
    ...rest
  },
  ref,
) {
  const classes = clsx(
    styles.button,
    styles[variant],
    styles[size],
    block && styles.block,
    loading && styles.loading,
    className,
  );
  const content = (
    <>
      {loading && (
        <span className={styles.spinner}>
          <Spinner size={size === "sm" ? 14 : 16} />
        </span>
      )}
      <span className={styles.content}>
        {iconLeft}
        {children !== undefined && children !== null && <span>{children}</span>}
        {iconRight}
      </span>
    </>
  );

  const inactive = disabled || loading;

  if (to !== undefined) {
    return (
      <Link
        ref={ref}
        to={to}
        className={classes}
        aria-disabled={inactive || undefined}
        tabIndex={inactive ? -1 : undefined}
        onClick={inactive ? (event) => event.preventDefault() : undefined}
        {...rest}
      >
        {content}
      </Link>
    );
  }

  if (href !== undefined) {
    return (
      <a ref={ref} href={href} className={classes} aria-disabled={inactive || undefined} {...rest}>
        {content}
      </a>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={inactive}
      aria-busy={loading || undefined}
      {...rest}
    >
      {content}
    </button>
  );
});

export default Button;
