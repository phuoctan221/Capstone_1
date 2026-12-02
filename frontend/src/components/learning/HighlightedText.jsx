import { Fragment } from "react";

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Render `text` with every whole-word occurrence of `terms` wrapped in <mark>.
 * Builds React nodes from string pieces — never injects HTML (BUG-004 / TC-SEC-05).
 *
 * @param {{ text: string, terms: string|string[], className?: string, markClassName?: string }} props
 */
export default function HighlightedText({ text, terms, className, markClassName }) {
  const source = String(text ?? "");
  const list = (Array.isArray(terms) ? terms : [terms])
    .map((term) => String(term ?? "").trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (!source || !list.length) return <span className={className}>{source}</span>;
  const pattern = new RegExp(`(?<![\\p{L}])(${list.map(escape).join("|")})(?![\\p{L}])`, "giu");
  const parts = source.split(pattern);
  return (
    <span className={className}>
      {parts.map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} className={markClassName}>
            {part}
          </mark>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </span>
  );
}
