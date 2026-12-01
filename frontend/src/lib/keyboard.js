import { useEffect, useRef } from "react";

/** True when the key event comes from a place where the user is typing text. */
export function isTypingTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return false;
  const type = (target.getAttribute("type") || "text").toLowerCase();
  return !["checkbox", "radio", "button", "submit", "reset", "range"].includes(type);
}

/** Normalise digits from the main row and the numpad: "Digit3"/"Numpad3"/"3" -> "3". */
export function keyName(event) {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code || "");
  if (digit) return digit[1];
  return event.key;
}

/**
 * Global single-key shortcuts while a screen is mounted.
 *
 * @param {Record<string, (event: KeyboardEvent) => void>} bindings
 *   Keys as `keyName()` returns them: "1".."4", "Enter", " ", "h", "s", "Escape"…
 *   Letter keys are matched case-insensitively.
 * @param {{ enabled?: boolean, allowInInputs?: string[] }} [options]
 *   `allowInInputs` lists keys that still fire while typing (e.g. ["Enter"]).
 */
export function useHotkeys(bindings, { enabled = true, allowInInputs = [] } = {}) {
  const ref = useRef(bindings);
  ref.current = bindings;

  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = keyName(event);
      const handler = ref.current[key] || ref.current[key.length === 1 ? key.toLowerCase() : key];
      if (!handler) return;
      // Shortcuts of the page behind must not fire while a dialog/drawer is open.
      if (document.querySelector('[aria-modal="true"]')) return;
      if (isTypingTarget(event.target) && !allowInInputs.includes(key)) return;
      // Let buttons/links handle their own Enter/Space activation.
      if ((key === "Enter" || key === " ") && event.target instanceof Element) {
        const tag = event.target.tagName;
        if ((tag === "BUTTON" || tag === "A") && !allowInInputs.includes(key)) return;
      }
      event.preventDefault();
      handler(event);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, allowInInputs.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
}
