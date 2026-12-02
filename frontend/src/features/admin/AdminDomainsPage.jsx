import { useEffect, useState } from "react";
import PageHeader from "../../components/ui/PageHeader";
import Card, { CardHeader } from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Textarea from "../../components/ui/Textarea";
import Switch from "../../components/ui/Switch";
import Button from "../../components/ui/Button";
import Callout from "../../components/ui/Callout";
import ErrorCallout from "../../components/ui/ErrorCallout";
import Skeleton from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/Toast";
import { DOMAIN_META } from "../../components/learning/meta";
import { useAsync } from "../../hooks/useAsync";
import { fetchAdminDomains, updateAdminDomain } from "../../services/adminService";
import { normalizeApiError } from "../../lib/errors";
import { formatNumber } from "../../lib/format";
import styles from "./admin.module.css";

function DomainCard({ domain, onSaved }) {
  const toast = useToast();
  const initial = () => ({
    name_vi: domain.name_vi || "",
    name: domain.name || "",
    description: domain.description || "",
    order: domain.order ?? 0,
    active: domain.active !== false,
  });
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setForm(initial()), [domain]);

  const set = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));
  const save = async (event) => {
    event.preventDefault();
    if (!form.name_vi.trim() || !form.name.trim()) {
      setError("Tên tiếng Việt và tên tiếng Anh không được để trống.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateAdminDomain(domain.slug, {
        name_vi: form.name_vi.trim(),
        name: form.name.trim(),
        description: form.description.trim(),
        order: Number(form.order) || 0,
        active: form.active,
      });
      toast.show({ tone: "ok", message: `Đã lưu lĩnh vực ${form.name_vi.trim()}.` });
      onSaved();
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card aria-labelledby={`domain-${domain.slug}`}>
      <CardHeader
        id={`domain-${domain.slug}`}
        title={DOMAIN_META[domain.slug]?.label || domain.slug}
        subtitle={`slug: ${domain.slug}`}
      />
      <form className={styles.page} onSubmit={save} noValidate>
        <Input label="Slug" value={domain.slug} readOnly help="Định danh cố định, không đổi được." />
        <Input label="Tên tiếng Việt" value={form.name_vi} onChange={set("name_vi")} maxLength={80} />
        <Input label="Tên tiếng Anh" value={form.name} onChange={set("name")} maxLength={80} />
        <Textarea label="Mô tả" value={form.description} onChange={set("description")} maxLength={300} optional />
        <Input label="Thứ tự hiển thị" type="number" min={0} max={999} value={form.order} onChange={set("order")} />
        <Switch
          label={form.active ? "Đang hiển thị cho học viên" : "Đang ẩn với học viên"}
          checked={form.active}
          onChange={(value) => setForm((old) => ({ ...old, active: value }))}
        />
        <dl className={styles.kv}>
          <dt>Từ vựng</dt>
          <dd>{formatNumber(domain.vocabulary_count ?? 0)}</dd>
          <dt>Cấp độ có bài học</dt>
          <dd>{formatNumber(domain.lesson_count ?? 0)}</dd>
        </dl>
        {error && (
          <Callout tone="bad" live>
            {error}
          </Callout>
        )}
        <div className={styles.cardActions}>
          <Button type="submit" variant="primary" loading={saving}>
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** SCR-26 Lĩnh vực: exactly three domains; edit names/description/order/visibility only. */
export default function AdminDomainsPage() {
  const { data, error, loading, reload } = useAsync(fetchAdminDomains, []);
  return (
    <div className={styles.page}>
      <PageHeader
        title="Lĩnh vực"
        lead="Ba lĩnh vực cố định của MVP. Có thể đổi tên, mô tả, thứ tự và hiển thị; không thêm hoặc xóa."
      />
      <Callout tone="warn">
        Ẩn một lĩnh vực sẽ làm bài học của lĩnh vực đó biến mất khỏi lộ trình học viên. Tiến độ đã có vẫn được giữ
        nguyên.
      </Callout>
      {error && <ErrorCallout error={error} onRetry={reload} />}
      <div className={styles.grid3}>
        {loading && [0, 1, 2].map((key) => <Skeleton key={key} height={520} radius="md" />)}
        {(Array.isArray(data) ? data : data?.domains || []).map((domain) => (
          <DomainCard key={domain.slug} domain={domain} onSaved={reload} />
        ))}
      </div>
    </div>
  );
}
