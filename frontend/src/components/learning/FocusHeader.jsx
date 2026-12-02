import { useEffect, useState } from "react";
import { Timer, X } from "lucide-react";
import Icon from "../ui/Icon";
import IconButton from "../ui/IconButton";
import { SegmentedProgress } from "../ui/Progress";
import styles from "./FocusHeader.module.css";

function useElapsed(startedAt, running) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  const start = startedAt ? new Date(startedAt).getTime() : now;
  return Math.max(0, Math.floor((now - start) / 1000));
}

const mmss = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * Header for focus mode: exit, session name, one segment per item, counter, timer.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {string} [props.subtitle]
 * @param {Array<'done'|'miss'|'current'|'todo'>} [props.segments]
 * @param {string} [props.counter] e.g. "5/10"
 * @param {string|number|Date} [props.startedAt] Shows an elapsed timer when given.
 * @param {boolean} [props.timerRunning=true]
 * @param {() => void} props.onExit
 * @param {any} [props.extra] Right-side content (e.g. autosave chip).
 */
export default function FocusHeader({
  title,
  subtitle,
  segments,
  counter,
  startedAt,
  timerRunning = true,
  onExit,
  extra,
}) {
  const elapsed = useElapsed(startedAt, timerRunning && Boolean(startedAt));
  return (
    <header className={styles.header}>
      <IconButton label="Thoát" onClick={onExit}>
        <Icon as={X} />
      </IconButton>
      <div className={styles.titles}>
        <strong>{title}</strong>
        {subtitle && <span>{subtitle}</span>}
      </div>
      {segments && <SegmentedProgress items={segments} className={styles.progress} />}
      {counter && (
        <span className={styles.counter} aria-label={`Câu ${counter}`}>
          {counter}
        </span>
      )}
      {extra}
      {startedAt && (
        <span className={styles.timer} title="Thời gian của phiên">
          <Icon as={Timer} size={16} />
          <span className="sr-only">Thời gian: </span>
          {mmss(elapsed)}
        </span>
      )}
    </header>
  );
}
