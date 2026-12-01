import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import Icon from "./Icon";
import styles from "./Menu.module.css";

const MenuContext = createContext({ close: () => {} });

const ITEM_SELECTOR =
  '[role="menuitem"]:not([aria-disabled="true"]),[role="menuitemcheckbox"]:not([aria-disabled="true"])';

/**
 * Dropdown menu (WAI-ARIA menu button pattern).
 * Keyboard: Enter/Space/↓ open and focus the first item, ↑/↓/Home/End move,
 * Esc closes and returns focus to the trigger, Tab closes.
 *
 * @param {object} props
 * @param {(triggerProps: object) => import('react').ReactNode} props.trigger
 *   Render prop; spread `triggerProps` onto a button (ref, aria attributes, handlers).
 * @param {string} props.label Accessible name of the menu.
 * @param {'start'|'end'} [props.align='end'] Horizontal alignment to the trigger.
 * @param {string} [props.className] Extra class for the popover.
 */
export default function Menu({ trigger, label, align = "end", className, children }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const rootRef = useRef(null);
  const focusTarget = useRef("first");
  const menuId = useId();

  const items = () => Array.from(menuRef.current?.querySelectorAll(ITEM_SELECTOR) || []);

  const close = useCallback((returnFocus = true) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const list = items();
    const target = focusTarget.current === "last" ? list[list.length - 1] : list[0];
    target?.focus();

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) close(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);

  const openWith = (target) => {
    focusTarget.current = target;
    setOpen(true);
  };

  const onTriggerKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openWith("first");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openWith("last");
    }
  };

  const onMenuKeyDown = (event) => {
    const list = items();
    const index = list.indexOf(document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      list[(index + 1) % list.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      list[(index - 1 + list.length) % list.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      list[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      list[list.length - 1]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "Tab") {
      close(false);
    }
  };

  const triggerProps = {
    ref: triggerRef,
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": open ? menuId : undefined,
    onClick: () => (open ? close(false) : openWith("first")),
    onKeyDown: onTriggerKeyDown,
  };

  return (
    <MenuContext.Provider value={{ close }}>
      <div className={styles.root} ref={rootRef}>
        {trigger(triggerProps)}
        {open && (
          <div
            id={menuId}
            ref={menuRef}
            role="menu"
            tabIndex={-1}
            aria-label={label}
            className={clsx(styles.menu, styles[align], className)}
            onKeyDown={onMenuKeyDown}
          >
            {children}
          </div>
        )}
      </div>
    </MenuContext.Provider>
  );
}

/**
 * Menu entry. Renders a router link when `to` is given, otherwise a button.
 * @param {{ to?: string, onSelect?: () => void, icon?: any, tone?: 'default'|'danger', disabled?: boolean }} props
 */
export function MenuItem({ to, onSelect, icon, tone = "default", disabled = false, children }) {
  const { close } = useContext(MenuContext);
  const className = clsx(styles.item, tone === "danger" && styles.danger);
  const inner = (
    <>
      {icon && <Icon as={icon} size={16} className={styles.itemIcon} />}
      <span>{children}</span>
    </>
  );
  if (to && !disabled) {
    return (
      <Link role="menuitem" tabIndex={-1} to={to} className={className} onClick={() => close(false)}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      className={className}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (disabled) return;
        close(false);
        onSelect?.();
      }}
    >
      {inner}
    </button>
  );
}

/**
 * Toggle entry (`role="menuitemcheckbox"`). Stays open after toggling.
 * @param {{ checked: boolean, onChange: (next: boolean) => void, description?: string, disabled?: boolean }} props
 */
export function MenuItemCheckbox({ checked, onChange, description, disabled = false, children }) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      className={clsx(styles.item, styles.checkItem)}
      onClick={() => !disabled && onChange(!checked)}
    >
      <span className={styles.checkText}>
        <span>{children}</span>
        {description && <small>{description}</small>}
      </span>
      <span className={clsx(styles.switch, checked && styles.switchOn)} aria-hidden="true" />
    </button>
  );
}

/** Non-interactive header block inside a menu. */
export function MenuHeader({ children }) {
  return (
    <div className={styles.header} role="presentation">
      {children}
    </div>
  );
}

export function MenuSeparator() {
  return <div className={styles.separator} role="separator" />;
}
