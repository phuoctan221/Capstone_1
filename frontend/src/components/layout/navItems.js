import {
  BookOpen,
  ChartLine,
  Database,
  Gauge,
  GraduationCap,
  History,
  House,
  Layers,
  ListChecks,
  Map,
  Mic,
  Repeat2,
  Sparkles,
  Upload,
  Users,
  Library,
} from "lucide-react";

/**
 * Navigation model shared by Sidebar and BottomTabBar.
 * - `badge: "due"` shows the number of words due for review (hidden when 0).
 * - `tag` shows a small outline label (e.g. "Beta" for features outside the MVP).
 * - `tab` puts the item in the mobile bottom tab bar (`short` is its label).
 *
 * Items for screens that do not exist yet are added in the phase that builds them
 * (e.g. Nhập dữ liệu → Phase 4) so the nav never links to a
 * missing page.
 */
export const LEARNER_NAV = [
  {
    group: "Học tập",
    items: [
      { to: "/dashboard", label: "Tổng quan", icon: House, tab: true },
      { to: "/learn", label: "Lộ trình học", short: "Lộ trình", icon: Map, tab: true },
      { to: "/review", label: "Ôn tập", icon: Repeat2, badge: "due", tab: true },
      { to: "/vocabulary", label: "Kho từ vựng", short: "Từ vựng", icon: BookOpen, tab: true },
    ],
  },
  {
    group: "Theo dõi",
    items: [
      { to: "/progress", label: "Tiến độ", icon: ChartLine, tab: true },
      { to: "/history", label: "Lịch sử học", icon: History },
    ],
  },
  {
    group: "Mở rộng",
    items: [
      { to: "/story", label: "Truyện AI", icon: Sparkles, tag: "Beta" },
      { to: "/speaking", label: "Luyện phát âm", icon: Mic, tag: "Beta" },
    ],
  },
];

export const ADMIN_NAV = [
  {
    group: "Quản trị",
    items: [
      { to: "/admin", end: true, label: "Tổng quan hệ thống", icon: Gauge },
      { to: "/admin/users", label: "Người dùng", icon: Users },
      { to: "/admin/vocabulary", label: "Từ vựng", icon: Database },
      { to: "/admin/domains", label: "Lĩnh vực", icon: Layers },
      { to: "/admin/import", label: "Nhập dữ liệu", icon: Upload },
      { to: "/admin/lessons", label: "Bài học", icon: Library },
      { to: "/admin/exercises", label: "Câu hỏi", icon: ListChecks },
    ],
  },
  {
    group: "Khác",
    items: [{ to: "/dashboard", label: "Giao diện học viên", icon: GraduationCap }],
  },
];

export const LEARNER_TABS = LEARNER_NAV.flatMap((group) => group.items).filter((item) => item.tab);
