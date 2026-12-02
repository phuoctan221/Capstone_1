import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Lock, LockOpen, MoreHorizontal, Search, ShieldCheck, Trash2, UserRound } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import DataTable from "../../components/ui/DataTable";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Pill from "../../components/ui/Pill";
import Avatar from "../../components/ui/Avatar";
import Icon from "../../components/ui/Icon";
import IconButton from "../../components/ui/IconButton";
import Menu, { MenuItem, MenuSeparator } from "../../components/ui/Menu";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import ErrorCallout from "../../components/ui/ErrorCallout";
import { useToast } from "../../components/ui/Toast";
import { useAuth } from "../../auth/AuthProvider";
import { useAsync } from "../../hooks/useAsync";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { deleteAdminUser, fetchAdminUsers, setAdminUserStatus, setUserRole } from "../../services/adminService";
import { normalizeApiError } from "../../lib/errors";
import { formatDate, formatNumber, formatRelative } from "../../lib/format";
import styles from "./admin.module.css";

const PAGE_SIZE = 20;

/** SCR-23 Người dùng (admin). */
export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(null); // { type, user }
  const [actionError, setActionError] = useState(null);
  const query = useDebouncedValue(search, 250);

  const { data, error, loading, reload } = useAsync(
    () =>
      fetchAdminUsers({
        page,
        page_size: PAGE_SIZE,
        ...(query.trim() && { search: query.trim() }),
        ...(role && { role }),
        ...(status && { status }),
      }),
    [page, query, role, status],
    { keepData: true },
  );

  const run = async () => {
    const { type, user } = action;
    setActionError(null);
    try {
      if (type === "role") await setUserRole(user.id, user.role === "admin" ? "user" : "admin");
      if (type === "lock") await setAdminUserStatus(user.id, !user.is_active);
      if (type === "delete") await deleteAdminUser(user.id);
      toast.show({
        tone: "ok",
        message:
          type === "delete"
            ? `Đã xóa tài khoản ${user.email}.`
            : type === "role"
              ? `Đã đổi vai trò của ${user.email}.`
              : `Đã ${user.is_active ? "khóa" : "mở khóa"} tài khoản ${user.email}.`,
      });
      setAction(null);
      reload();
    } catch (err) {
      setActionError(normalizeApiError(err).message);
      throw err;
    }
  };

  const dialog =
    action &&
    {
      role: {
        title: action.user.role === "admin" ? "Gỡ quyền quản trị?" : "Cấp quyền quản trị?",
        description:
          action.user.role === "admin"
            ? `${action.user.email} sẽ trở thành học viên và không vào được trang quản trị.`
            : `${action.user.email} sẽ có toàn quyền quản lý người dùng và nội dung.`,
        confirmLabel: action.user.role === "admin" ? "Gỡ quyền" : "Cấp quyền",
        tone: "primary",
      },
      lock: {
        title: action.user.is_active ? "Khóa tài khoản?" : "Mở khóa tài khoản?",
        description: action.user.is_active
          ? `${action.user.email} bị đăng xuất ngay trên mọi thiết bị và không đăng nhập được cho tới khi mở khóa.`
          : `${action.user.email} có thể đăng nhập lại.`,
        confirmLabel: action.user.is_active ? "Khóa tài khoản" : "Mở khóa",
        tone: action.user.is_active ? "danger" : "primary",
      },
      delete: {
        title: "Xóa tài khoản và toàn bộ dữ liệu học?",
        description: "Tiến độ, lịch ôn và lịch sử của người dùng này bị xóa vĩnh viễn. Không thể hoàn tác.",
        confirmLabel: "Xóa vĩnh viễn",
        tone: "danger",
        requireText: action.user.email,
        requireLabel: "Nhập email của tài khoản để xác nhận",
      },
    }[action.type];

  return (
    <div className={styles.page}>
      <PageHeader title="Người dùng" lead="Tìm kiếm, đổi vai trò, khóa hoặc xóa tài khoản." />
      {error && <ErrorCallout error={error} onRetry={reload} />}
      <DataTable
        caption="Danh sách người dùng"
        rowKey={(row) => row.id}
        rows={data?.items || []}
        loading={loading && !data}
        page={page}
        pageSize={PAGE_SIZE}
        total={data?.total ?? 0}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/admin/users/${encodeURIComponent(row.id)}`)}
        empty="Không có người dùng nào khớp bộ lọc."
        toolbar={
          <div className={styles.toolbar}>
            <Input
              label="Tìm người dùng"
              labelHidden
              size="sm"
              icon={Search}
              type="search"
              placeholder="Tên hoặc email…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className={styles.grow}
            />
            <Select
              label="Vai trò"
              labelHidden
              size="sm"
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setPage(1);
              }}
              options={[
                { value: "", label: "Mọi vai trò" },
                { value: "user", label: "Học viên" },
                { value: "admin", label: "Quản trị viên" },
              ]}
              className={styles.fixed}
            />
            <Select
              label="Trạng thái"
              labelHidden
              size="sm"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              options={[
                { value: "", label: "Mọi trạng thái" },
                { value: "active", label: "Đang hoạt động" },
                { value: "locked", label: "Đã khóa" },
              ]}
              className={styles.fixed}
            />
            <span className={styles.muted}>{data ? `${formatNumber(data.total)} tài khoản` : ""}</span>
          </div>
        }
        columns={[
          {
            key: "user",
            header: "Người dùng",
            render: (row) => (
              <span className={styles.userCell}>
                <Avatar user={row} size="sm" tone={row.role === "admin" ? "meaning" : "brand"} />
                <div>
                  <strong>
                    {row.username || "—"}
                    {row.id === me?.id ? " (bạn)" : ""}
                  </strong>
                  <span>{row.email}</span>
                </div>
              </span>
            ),
          },
          {
            key: "role",
            header: "Vai trò",
            render: (row) => (
              <Pill tone={row.role === "admin" ? "meaning" : "neutral"}>
                {row.role === "admin" ? "Quản trị" : "Học viên"}
              </Pill>
            ),
          },
          {
            key: "status",
            header: "Trạng thái",
            render: (row) => <Pill tone={row.is_active ? "ok" : "bad"}>{row.is_active ? "Hoạt động" : "Đã khóa"}</Pill>,
          },
          { key: "level", header: "Trình độ", render: (row) => row.learning_level || "—" },
          { key: "words", header: "Từ đã học", align: "right", render: (row) => formatNumber(row.words_studied ?? 0) },
          { key: "active", header: "Hoạt động gần nhất", render: (row) => formatRelative(row.last_active_at) || "—" },
          { key: "created", header: "Ngày tạo", render: (row) => formatDate(row.created_at) || "—" },
          {
            key: "actions",
            header: "Thao tác",
            srHeader: true,
            render: (row) => {
              const self = row.id === me?.id;
              return (
                <div className={styles.actionsCell}>
                  <Menu
                    label={`Thao tác với ${row.email}`}
                    trigger={(props) => (
                      <IconButton {...props} label={`Thao tác với ${row.email}`} variant="ghost" size="sm">
                        <Icon as={MoreHorizontal} />
                      </IconButton>
                    )}
                  >
                    <MenuItem icon={Eye} to={`/admin/users/${encodeURIComponent(row.id)}`}>
                      Xem chi tiết
                    </MenuItem>
                    <MenuItem
                      icon={row.role === "admin" ? UserRound : ShieldCheck}
                      disabled={self}
                      onSelect={() => setAction({ type: "role", user: row })}
                    >
                      {row.role === "admin" ? "Chuyển thành học viên" : "Cấp quyền quản trị"}
                    </MenuItem>
                    <MenuItem
                      icon={row.is_active ? Lock : LockOpen}
                      disabled={self}
                      onSelect={() => setAction({ type: "lock", user: row })}
                    >
                      {row.is_active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                    </MenuItem>
                    <MenuSeparator />
                    <MenuItem
                      icon={Trash2}
                      tone="danger"
                      disabled={self}
                      onSelect={() => setAction({ type: "delete", user: row })}
                    >
                      Xóa tài khoản
                    </MenuItem>
                  </Menu>
                </div>
              );
            },
          },
        ]}
      />
      <ConfirmDialog
        open={Boolean(action)}
        {...(dialog || {})}
        error={actionError}
        onCancel={() => {
          setAction(null);
          setActionError(null);
        }}
        onConfirm={run}
      />
    </div>
  );
}
