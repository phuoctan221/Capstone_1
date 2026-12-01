import { useId, useRef } from "react";
import clsx from "clsx";
import { formatNumber } from "../../lib/format";
import styles from "./Tabs.module.css";

/**
 * Controlled tab list (WAI-ARIA tabs, automatic activation, ←/→/Home/End).
 * Render the matching panel yourself with <TabPanel>.
 *
 * @param {object} props
 * @param {string} props.label Accessible name of the tab list.
 * @param {Array<{id: string, label: any, count?: number}>} props.tabs
 * @param {string} props.value Active tab id.
 * @param {(id: string) => void} props.onChange
 * @param {string} [props.idBase] Prefix shared with TabPanel; generated when omitted.
 */
export default function Tabs({ label, tabs, value, onChange, idBase, className }) {
  const auto = useId().replace(/:/g, "");
  const base = idBase || `tabs${auto}`;
  const refs = useRef({});

  const focusTab = (index) => {
    const tab = tabs[(index + tabs.length) % tabs.length];
    onChange(tab.id);
    refs.current[tab.id]?.focus();
  };

  const onKeyDown = (event) => {
    const index = tabs.findIndex((tab) => tab.id === value);
    if (event.key === "ArrowRight") focusTab(index + 1);
    else if (event.key === "ArrowLeft") focusTab(index - 1);
    else if (event.key === "Home") focusTab(0);
    else if (event.key === "End") focusTab(tabs.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <div role="tablist" tabIndex={-1} aria-label={label} className={clsx(styles.tabs, className)} onKeyDown={onKeyDown}>
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              refs.current[tab.id] = node;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`${base}-panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            className={styles.tab}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
            {Number.isFinite(tab.count) && <span className={styles.count}>{formatNumber(tab.count)}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Panel for a tab rendered by <Tabs idBase=…>. */
export function TabPanel({ idBase, id, children, className }) {
  return (
    <div
      role="tabpanel"
      id={`${idBase}-panel-${id}`}
      aria-labelledby={`${idBase}-tab-${id}`}
      tabIndex={0}
      className={className}
    >
      {children}
    </div>
  );
}
