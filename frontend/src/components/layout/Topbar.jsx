import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Bell, Flame, GraduationCap, LogOut, Search, Settings2, ShieldCheck, Star, User } from "lucide-react";
import Icon from "../ui/Icon";
import IconButton from "../ui/IconButton";
import Avatar from "../ui/Avatar";
import Pill from "../ui/Pill";
import Menu, { MenuHeader, MenuItem, MenuItemCheckbox, MenuSeparator } from "../ui/Menu";
import Logo from "./Logo";
import { useToast } from "../ui/Toast";
import { formatNumber } from "../../lib/format";
import { canNotify, disableReminder, enableReminder, isReminderEnabled } from "../../hooks/useDailyReminder";
import styles from "./Topbar.module.css";

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || "");

/** Global vocabulary search. Ctrl/⌘+K focuses it; Enter opens the catalogue. */
function GlobalSearch() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const inputRef = useRef(null);
  const [value, setValue] = useState("");

  // Mirror the catalogue query so the box shows what is being searched.
  useEffect(() => {
    if (location.pathname === "/vocabulary") setValue(params.get("q") || "");
  }, [location.pathname, params]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (event) => {
    event.preventDefault();
    const query = value.trim();
    navigate(query ? `/vocabulary?q=${encodeURIComponent(query)}` : "/vocabulary");
  };

  return (
    <>
      {/* Phones: no room for the box — open the catalogue, which has its own search. */}
      <IconButton to="/vocabulary" label="Tìm từ vựng" className={styles.searchButton}>
        <Icon as={Search} />
      </IconButton>
      <form role="search" className={styles.search} onSubmit={submit}>
        <label htmlFor="global-search" className="sr-only">
          Tìm từ vựng
        </label>
        <Icon as={Search} size={16} className={styles.searchIcon} />
        <input
          ref={inputRef}
          id="global-search"
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") event.currentTarget.blur();
          }}
          placeholder="Tìm từ vựng, ví dụ, nghĩa…"
          autoComplete="off"
          spellCheck={false}
        />
        <kbd className={styles.kbd} aria-hidden="true">
          {IS_MAC ? "⌘ K" : "Ctrl K"}
        </kbd>
      </form>
    </>
  );
}

/** Bell: the only notification the app really has is the daily study reminder. */
function ReminderMenu() {
  const toast = useToast();
  const [enabled, setEnabled] = useState(isReminderEnabled);
  const supported = canNotify();

  const toggle = async (next) => {
    if (!next) {
      disableReminder();
      setEnabled(false);
      return;
    }
    const granted = await enableReminder();
    setEnabled(granted);
    if (!granted) {
      toast.show({
        tone: "warn",
        message:
          "Trình duyệt đang chặn thông báo. Cho phép thông báo cho trang này trong cài đặt trình duyệt rồi bật lại.",
      });
    }
  };

  return (
    <Menu
      label="Thông báo"
      trigger={(props) => (
        <IconButton {...props} label="Thông báo">
          <Icon as={Bell} />
        </IconButton>
      )}
    >
      <MenuHeader>
        <strong className={styles.menuTitle}>Thông báo</strong>
      </MenuHeader>
      {supported ? (
        <MenuItemCheckbox
          checked={enabled}
          onChange={toggle}
          description="Nhắc một lần mỗi ngày khi bạn chưa đạt mục tiêu."
        >
          Nhắc học hằng ngày
        </MenuItemCheckbox>
      ) : (
        <p className={styles.menuNote}>Trình duyệt này không hỗ trợ thông báo.</p>
      )}
    </Menu>
  );
}

function AccountMenu({ user, caption, isAdmin, variant, onLogout }) {
  return (
    <Menu
      label="Tài khoản"
      trigger={(props) => (
        <button type="button" className={styles.avatarButton} aria-label="Tài khoản" {...props}>
          <Avatar user={user} size="sm" tone={isAdmin ? "meaning" : "brand"} />
        </button>
      )}
    >
      <MenuHeader>
        <strong className={styles.menuTitle}>{user?.username || "Tài khoản"}</strong>
        <span className={styles.menuSub}>{user?.email}</span>
        {caption && <span className={styles.menuSub}>{caption}</span>}
      </MenuHeader>
      {variant === "admin" ? (
        <MenuItem to="/dashboard" icon={GraduationCap}>
          Giao diện học viên
        </MenuItem>
      ) : (
        isAdmin && (
          <MenuItem to="/admin" icon={ShieldCheck}>
            Trang quản trị
          </MenuItem>
        )
      )}
      <MenuItem to="/profile" icon={User}>
        Hồ sơ
      </MenuItem>
      {variant !== "admin" && (
        <MenuItem to="/settings/learning" icon={Settings2}>
          Cài đặt học tập
        </MenuItem>
      )}
      <MenuSeparator />
      <MenuItem icon={LogOut} tone="danger" onSelect={onLogout}>
        Đăng xuất
      </MenuItem>
    </Menu>
  );
}

/**
 * Sticky top bar.
 * learner: search · streak · XP · reminder bell · account menu
 * admin:   "Vai trò: Admin" · account menu (admin search arrives with the admin screens)
 *
 * @param {{ variant: 'learner'|'admin', user: object, isAdmin: boolean, caption?: string,
 *   homeTo: string, onLogout: () => void }} props
 */
export default function Topbar({ variant, user, isAdmin, caption, homeTo, onLogout }) {
  const xp = Number(user?.xp);
  const streak = Number(user?.streak);
  const level = Number(user?.level);

  return (
    <header className={styles.topbar}>
      <Logo to={homeTo} compact className={styles.mobileLogo} />
      {variant === "learner" ? <GlobalSearch /> : <div className={styles.spacer} />}

      <div className={styles.right}>
        {variant === "learner" && Number.isFinite(streak) && (
          <span className={styles.streak} title="Chuỗi ngày học liên tiếp">
            <Icon as={Flame} className={styles.flame} />
            <span>
              {formatNumber(streak)}
              <span className={styles.streakUnit}> ngày</span>
              <span className="sr-only"> học liên tiếp</span>
            </span>
          </span>
        )}
        {variant === "learner" && Number.isFinite(xp) && (
          <span className={styles.xp} title="Điểm kinh nghiệm">
            <Icon as={Star} size={16} className={styles.star} />
            <span>
              {formatNumber(xp)} XP
              {Number.isFinite(level) && level > 0 ? ` · Cấp ${level}` : ""}
            </span>
          </span>
        )}
        {variant === "admin" && (
          <Pill tone="brand" icon={<Icon as={ShieldCheck} size={14} />} className={styles.rolePill}>
            Vai trò: Admin
          </Pill>
        )}
        {variant === "learner" && <ReminderMenu />}
        <AccountMenu user={user} caption={caption} isAdmin={isAdmin} variant={variant} onLogout={onLogout} />
      </div>
    </header>
  );
}
