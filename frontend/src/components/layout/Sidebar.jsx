import { NavLink } from "react-router-dom";
import { LogOut } from "lucide-react";
import clsx from "clsx";
import Logo from "./Logo";
import Icon from "../ui/Icon";
import IconButton from "../ui/IconButton";
import Avatar from "../ui/Avatar";
import { formatNumber } from "../../lib/format";
import styles from "./Sidebar.module.css";

/**
 * Left navigation. Full width ≥ 1280 px, icon rail 768–1279 px, hidden below 768 px
 * (the BottomTabBar takes over on phones).
 *
 * @param {object} props
 * @param {Array<{group: string, items: Array}>} props.nav See navItems.js.
 * @param {string} props.homeTo Logo link.
 * @param {string} props.subtitle Logo subtitle.
 * @param {Record<string, number|null>} [props.badges] Values for `badge` keys.
 * @param {object} props.user
 * @param {string} props.userCaption e.g. "Học viên · B1".
 * @param {'brand'|'meaning'} [props.avatarTone]
 * @param {() => void} props.onLogout
 * @param {string} props.navLabel aria-label of the <nav>.
 */
export default function Sidebar({
  nav,
  homeTo,
  subtitle,
  badges = {},
  user,
  userCaption,
  avatarTone = "brand",
  onLogout,
  navLabel,
}) {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <Logo to={homeTo} subtitle={subtitle} className={styles.logoFull} />
        <Logo to={homeTo} compact className={styles.logoCompact} />
      </div>

      <nav className={styles.nav} aria-label={navLabel}>
        {nav.map((group) => (
          <div key={group.group} className={styles.group}>
            <div className={styles.groupTitle} aria-hidden="true">
              {group.group}
            </div>
            <ul aria-label={group.group}>
              {group.items.map((item) => {
                const count = item.badge ? badges[item.badge] : null;
                const showCount = Number.isFinite(count) && count > 0;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) => clsx(styles.link, isActive && styles.active)}
                      title={item.label}
                    >
                      <Icon as={item.icon} className={styles.icon} />
                      <span className={styles.label}>{item.label}</span>
                      {showCount && (
                        <span className={styles.count}>
                          {formatNumber(count)}
                          <span className="sr-only"> từ đến hạn</span>
                        </span>
                      )}
                      {item.tag && (
                        <span className={styles.tag}>
                          <span className="sr-only">, </span>
                          {item.tag}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={styles.foot}>
        <Avatar user={user} tone={avatarTone} />
        <div className={styles.who}>
          <div className={styles.name}>{user?.username || user?.email || "Tài khoản"}</div>
          {userCaption && <div className={styles.caption}>{userCaption}</div>}
        </div>
        <IconButton label="Đăng xuất" variant="ghost" size="sm" onClick={onLogout} className={styles.logout}>
          <Icon as={LogOut} />
        </IconButton>
      </div>
    </aside>
  );
}
