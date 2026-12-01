import { NavLink } from "react-router-dom";
import clsx from "clsx";
import Icon from "../ui/Icon";
import { formatNumber } from "../../lib/format";
import styles from "./BottomTabBar.module.css";

/**
 * Phone navigation (< 768 px): Tổng quan, Lộ trình, Ôn tập, Từ vựng, Tiến độ.
 * @param {{ items: Array, badges?: Record<string, number|null> }} props
 */
export default function BottomTabBar({ items, badges = {} }) {
  return (
    <nav className={styles.tabbar} aria-label="Điều hướng chính">
      {items.map((item) => {
        const count = item.badge ? badges[item.badge] : null;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => clsx(styles.tab, isActive && styles.active)}
          >
            <span className={styles.iconWrap}>
              <Icon as={item.icon} size={20} />
              {Number.isFinite(count) && count > 0 && (
                <span className={styles.badge}>
                  {formatNumber(count)}
                  <span className="sr-only"> từ đến hạn</span>
                </span>
              )}
            </span>
            <span className={styles.label}>{item.short || item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
