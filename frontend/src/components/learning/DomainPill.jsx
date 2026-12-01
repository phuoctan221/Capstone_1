import Pill from "../ui/Pill";
import { domainMeta } from "./meta";

/**
 * Domain label (Tổng quát / CNTT / Thương mại).
 * @param {{ domain: string, full?: boolean }} props `full` uses the long name.
 */
export default function DomainPill({ domain, full = false, className }) {
  const meta = domainMeta(domain);
  if (!meta) return null;
  return (
    <Pill tone={meta.tone} className={className} title={meta.label}>
      {full ? meta.label : meta.short}
    </Pill>
  );
}
