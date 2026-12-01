import { useEffect, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let openCount = 0;

/**
 * Keep keyboard focus inside `ref` while `active`, close on Escape, lock page
 * scroll, and restore focus to the previously focused element when it ends.
 *
 * @param {import('react').RefObject<HTMLElement>} ref
 * @param {boolean} active
 * @param {{ onEscape?: () => void, initialFocus?: import('react').RefObject<HTMLElement> }} [options]
 */
export function useFocusTrap(ref, active, { onEscape, initialFocus } = {}) {
  const escapeRef = useRef(onEscape);
  escapeRef.current = onEscape;

  useEffect(() => {
    if (!active) return undefined;
    const container = ref.current;
    if (!container) return undefined;
    const previous = document.activeElement;

    const focusables = () =>
      Array.from(container.querySelectorAll(FOCUSABLE)).filter(
        (element) => !element.hasAttribute("inert") && element.getClientRects().length > 0,
      );

    const first = initialFocus?.current || focusables()[0] || container;
    first.focus({ preventScroll: true });

    openCount += 1;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        escapeRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;
      const list = focusables();
      if (!list.length) {
        event.preventDefault();
        container.focus();
        return;
      }
      const firstEl = list[0];
      const lastEl = list[list.length - 1];
      if (event.shiftKey && (document.activeElement === firstEl || !container.contains(document.activeElement))) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };
    container.addEventListener("keydown", onKeyDown);

    return () => {
      container.removeEventListener("keydown", onKeyDown);
      openCount = Math.max(0, openCount - 1);
      if (!openCount) document.body.style.overflow = "";
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
}
