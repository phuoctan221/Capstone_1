import { useState } from "react";
import { BookOpen, Map, Repeat2, Search, Settings2, Star, Trash2, User } from "lucide-react";
import Button from "../../components/ui/Button";
import IconButton from "../../components/ui/IconButton";
import Icon from "../../components/ui/Icon";
import Input, { PasswordInput } from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Textarea from "../../components/ui/Textarea";
import Checkbox from "../../components/ui/Checkbox";
import RadioGroup from "../../components/ui/RadioGroup";
import Switch from "../../components/ui/Switch";
import SegmentedControl from "../../components/ui/SegmentedControl";
import Pill, { CefrBadge } from "../../components/ui/Pill";
import Card, { CardHeader, StatCard } from "../../components/ui/Card";
import PageHeader from "../../components/ui/PageHeader";
import Tabs from "../../components/ui/Tabs";
import Callout from "../../components/ui/Callout";
import EmptyState from "../../components/ui/EmptyState";
import Skeleton from "../../components/ui/Skeleton";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Drawer from "../../components/ui/Drawer";
import Menu, { MenuItem, MenuSeparator } from "../../components/ui/Menu";
import DataTable from "../../components/ui/DataTable";
import { Meter, ProgressRing, SegmentedProgress } from "../../components/ui/Progress";
import { useToast } from "../../components/ui/Toast";
import SkillStrip, { TriSkill } from "../../components/learning/SkillStrip";
import WordEntry from "../../components/learning/WordEntry";
import DomainPill from "../../components/learning/DomainPill";
import { OptionGroup } from "../../components/learning/OptionCard";
import FeedbackBar from "../../components/learning/FeedbackBar";
import RatingButtons from "../../components/learning/RatingButtons";
import styles from "./UiShowcase.module.css";

// Development-only page (route /__ui exists only when import.meta.env.DEV).
// Sample values below exist only to display component states.
const SAMPLE_ROWS = Array.from({ length: 27 }, (_, i) => ({
  id: `w${i + 1}`,
  word: ["latency", "deploy", "stakeholder", "repository", "reluctant", "invoice"][i % 6],
  level: ["A2", "B1", "B2"][i % 3],
  score: (i * 37) % 100,
}));

function Section({ title, children }) {
  return (
    <section className={styles.section} aria-labelledby={`ui-${title}`}>
      <h2 id={`ui-${title}`} className={styles.sectionTitle}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function UiShowcase() {
  const toast = useToast();
  const [seg, setSeg] = useState(10);
  const [radio, setRadio] = useState("auto");
  const [checked, setChecked] = useState(true);
  const [switchOn, setSwitchOn] = useState(true);
  const [tab, setTab] = useState("all");
  const [confirm, setConfirm] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [option, setOption] = useState(null);
  const [checkedOption, setCheckedOption] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [selected, setSelected] = useState(new Set(["w2"]));
  const [rated, setRated] = useState(null);

  const options = [
    { value: "a", label: "gỡ lỗi chương trình" },
    { value: "b", label: "triển khai phần mềm lên môi trường chạy thật" },
    { value: "c", label: "sao lưu dữ liệu định kỳ" },
    { value: "d", label: "viết lại mã cho gọn hơn" },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Thư viện giao diện"
        lead="Trang nội bộ (chỉ ở chế độ dev) để kiểm tra mọi trạng thái component."
        crumbs={[{ label: "Dev", to: "/" }, { label: "UI" }]}
        actions={<Button variant="primary">Hành động chính</Button>}
      />

      <Section title="Button">
        <div className={styles.row}>
          <Button variant="primary">Primary</Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="dangerOutline">Danger outline</Button>
          <Button variant="primary" loading>
            Đang lưu
          </Button>
          <Button disabled>Disabled</Button>
          <Button variant="primary" size="sm" iconLeft={<Icon as={Repeat2} size={16} />}>
            Small
          </Button>
          <Button variant="primary" size="lg" iconRight={<Icon as={Map} />}>
            Large
          </Button>
          <IconButton label="Tìm kiếm">
            <Icon as={Search} />
          </IconButton>
          <IconButton label="Xóa" variant="ghost">
            <Icon as={Trash2} />
          </IconButton>
        </div>
      </Section>

      <Section title="Form">
        <div className={styles.grid3}>
          <Input label="Tên hiển thị" placeholder="Nguyễn Minh" help="3–30 ký tự." />
          <Input label="Email" defaultValue="minh@" error="Email chưa đúng định dạng." />
          <Input label="Email (chỉ đọc)" value="minh@example.com" readOnly />
          <PasswordInput label="Mật khẩu" defaultValue="secret12" />
          <Select
            label="Cấp độ"
            defaultValue="B1"
            options={["A1", "A2", "B1", "B2", "C1", "C2"].map((v) => ({ value: v, label: v }))}
          />
          <Input label="Tìm kiếm" icon={Search} labelHidden placeholder="Tìm từ…" size="sm" />
          <Textarea label="Ghi chú" optional placeholder="Mô tả lỗi nội dung…" />
          <div className={styles.stack}>
            <Checkbox
              label="Tôi đồng ý với điều khoản"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            <Checkbox label="Bắt buộc" error="Bạn cần đồng ý để tiếp tục." />
            <Switch label="Lĩnh vực đang hoạt động" checked={switchOn} onChange={setSwitchOn} />
          </div>
          <div className={styles.stack}>
            <RadioGroup
              legend="Định dạng"
              value={radio}
              onChange={setRadio}
              options={[
                { value: "auto", label: "Tự động theo kỹ năng yếu nhất" },
                { value: "flash", label: "Thẻ ghi nhớ", description: "Tự đánh giá Lại/Khó/Tốt/Dễ" },
              ]}
            />
            <SegmentedControl
              label="Mục tiêu mỗi ngày"
              value={seg}
              onChange={setSeg}
              options={[5, 10, 15, 20].map((v) => ({ value: v, label: `${v} từ` }))}
            />
          </div>
        </div>
      </Section>

      <Section title="Pill · CEFR · Domain">
        <div className={styles.row}>
          {["neutral", "brand", "ok", "warn", "bad", "info", "meaning", "spelling", "context"].map((tone) => (
            <Pill key={tone} tone={tone}>
              {tone}
            </Pill>
          ))}
          <Pill tone="outline">Beta</Pill>
          <CefrBadge level="B1" />
          <DomainPill domain="general" />
          <DomainPill domain="technology" />
          <DomainPill domain="business" />
        </div>
      </Section>

      <Section title="Card · Stat · Tabs · Callout">
        <div className={styles.grid4}>
          <StatCard label="Từ đã học" value="186" hint="+12 tuần này" icon={BookOpen} />
          <StatCard label="Độ chính xác" value="84%" trend={{ direction: "up", text: "↑ 6% so với tuần trước" }} />
          <StatCard label="Đến hạn" value="24" />
          <StatCard label="Chưa có dữ liệu" value={null} />
        </div>
        <Card>
          <CardHeader title="Tiêu đề thẻ" subtitle="Mô tả ngắn" action={<Button size="sm">Xem</Button>} />
          <Tabs
            label="Bộ lọc"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "all", label: "Tất cả", count: 1240 },
              { id: "pending", label: "Chờ duyệt", count: 18 },
              { id: "archived", label: "Lưu trữ" },
            ]}
          />
        </Card>
        <div className={styles.stack}>
          <Callout tone="info" title="Thông tin">
            Ôn từ đến hạn trước khi học từ mới.
          </Callout>
          <Callout tone="ok">Đã lưu thay đổi.</Callout>
          <Callout tone="warn">Đổi slug có thể làm hỏng liên kết hiện có.</Callout>
          <Callout tone="bad" title="Không lưu được">
            Kiểm tra kết nối mạng rồi thử lại.
          </Callout>
        </div>
      </Section>

      <Section title="Empty · Skeleton · Toast · Overlay">
        <div className={styles.grid2}>
          <Card>
            <EmptyState
              icon={Repeat2}
              title="Không còn từ nào đến hạn"
              description="Lần ôn tiếp theo: 09:00 ngày mai, 13 từ."
            >
              <Button variant="primary">Học 10 từ mới</Button>
            </EmptyState>
          </Card>
          <Card>
            <div className={styles.stack} role="status" aria-label="Đang tải">
              <Skeleton width="40%" height={20} />
              <Skeleton height={14} />
              <Skeleton width="80%" height={14} />
              <Skeleton height={120} radius="md" />
            </div>
          </Card>
        </div>
        <div className={styles.row}>
          <Button onClick={() => toast.show({ tone: "ok", message: "Đã lưu thay đổi" })}>Toast ok</Button>
          <Button
            onClick={() =>
              toast.show({
                tone: "bad",
                message:
                  "Chưa lưu được câu trả lời. Không có thay đổi nào được ghi; câu trả lời vẫn còn trên màn hình.",
                action: { label: "Gửi lại", onClick: () => toast.show({ message: "Đã gửi lại" }) },
              })
            }
          >
            Toast lỗi + Gửi lại
          </Button>
          <Button variant="dangerOutline" onClick={() => setConfirm(true)}>
            ConfirmDialog
          </Button>
          <Button onClick={() => setDrawer(true)}>Drawer</Button>
          <Menu
            label="Menu mẫu"
            align="start"
            trigger={(props) => (
              <Button {...props} iconLeft={<Icon as={User} size={16} />}>
                Menu
              </Button>
            )}
          >
            <MenuItem icon={User} onSelect={() => {}}>
              Hồ sơ
            </MenuItem>
            <MenuItem icon={Settings2} onSelect={() => {}}>
              Cài đặt
            </MenuItem>
            <MenuSeparator />
            <MenuItem icon={Trash2} tone="danger" onSelect={() => {}}>
              Xóa
            </MenuItem>
          </Menu>
        </div>
        <ConfirmDialog
          open={confirm}
          title="Yêu cầu xóa dữ liệu?"
          description="Hành động này không thể hoàn tác."
          requireText="minh@example.com"
          requireLabel="Nhập email của bạn để xác nhận"
          confirmLabel="Gửi yêu cầu"
          onConfirm={() => new Promise((resolve) => setTimeout(resolve, 600)).then(() => setConfirm(false))}
          onCancel={() => setConfirm(false)}
        />
        <Drawer
          open={drawer}
          onClose={() => setDrawer(false)}
          title="Sửa từ vựng"
          subtitle="latency"
          footer={
            <>
              <Button onClick={() => setDrawer(false)}>Lưu nháp</Button>
              <Button variant="primary" onClick={() => setDrawer(false)}>
                Duyệt và xuất bản
              </Button>
            </>
          }
        >
          <Input label="Từ" defaultValue="latency" />
          <Textarea label="Câu ví dụ" defaultValue="Network latency slowed the request." />
        </Drawer>
      </Section>

      <Section title="DataTable">
        <DataTable
          caption="Bảng mẫu"
          rowKey={(row) => row.id}
          rows={SAMPLE_ROWS}
          selectable
          selected={selected}
          onSelectedChange={setSelected}
          toolbar={<span className={styles.muted}>Đã chọn {selected.size}</span>}
          columns={[
            { key: "word", header: "Từ", sortable: true, render: (row) => <b className={styles.hw}>{row.word}</b> },
            { key: "level", header: "CEFR", sortable: true, render: (row) => <CefrBadge level={row.level} /> },
            { key: "score", header: "Điểm", sortable: true, align: "right" },
          ]}
        />
        <DataTable
          caption="Bảng đang tải"
          rowKey={(row) => row.id}
          rows={[]}
          loading
          columns={[
            { key: "a", header: "Cột A" },
            { key: "b", header: "Cột B" },
          ]}
        />
        <DataTable
          caption="Bảng trống"
          rowKey={(row) => row.id}
          rows={[]}
          columns={[{ key: "a", header: "Cột A" }]}
          empty={
            <EmptyState icon={Search} tone="neutral" title="Không tìm thấy kết quả" description="Thử bỏ bớt bộ lọc." />
          }
        />
      </Section>

      <Section title="Progress">
        <div className={styles.row}>
          <ProgressRing value={6} max={10} label="Mục tiêu hôm nay" />
          <div style={{ width: 240 }} className={styles.stack}>
            <Meter value={72} label="Nghĩa" tone="meaning" />
            <Meter value={48} label="Chính tả" tone="spelling" size="sm" />
            <Meter value={2340} max={2500} label="XP" tone="marigold" />
          </div>
          <div style={{ width: 320 }}>
            <SegmentedProgress
              items={["done", "done", "miss", "done", "current", "todo", "todo", "todo", "todo", "todo"]}
            />
          </div>
        </div>
      </Section>

      <Section title="SkillStrip · TriSkill · WordEntry">
        <div className={styles.row}>
          <SkillStrip mastery={{ meaning: 72, spelling: 48, context: 61 }} highlight="spelling" />
          <SkillStrip mastery={{ meaning: 90, spelling: 85, context: 80 }} size="md" />
          <SkillStrip mastery={{}} />
          <TriSkill mastery={{ meaning: 72, spelling: 22, context: 61 }} />
        </div>
        <Card padding="none">
          <WordEntry
            word="latency"
            ipa="/ˈleɪtənsi/"
            pos="noun"
            level="B1"
            domains={["technology"]}
            status="due"
            meaning="độ trễ"
            mastery={{ meaning: 64, spelling: 22, context: 41 }}
            to="/vocabulary"
          />
          <WordEntry
            word="stakeholder"
            pos="noun"
            level="B2"
            domains={["business"]}
            status="new"
            meaning="bên liên quan"
          />
        </Card>
      </Section>

      <Section title="OptionCard · FeedbackBar · RatingButtons">
        <OptionGroup
          label="Chọn nghĩa đúng"
          options={options}
          value={option}
          onChange={setOption}
          disabled={checkedOption}
          states={
            checkedOption
              ? { b: "correct", ...(option && option !== "b" ? { [option]: "wrong" } : {}), c: "removed" }
              : { c: "removed" }
          }
        />
        <div className={styles.row}>
          <Button variant="primary" disabled={!option || checkedOption} onClick={() => setCheckedOption(true)}>
            Kiểm tra
          </Button>
          <Button
            onClick={() => {
              setCheckedOption(false);
              setOption(null);
            }}
          >
            Làm lại
          </Button>
          <Button
            onClick={() =>
              setFeedback({
                correct: true,
                skill: "meaning",
                xpGained: 10,
                scoreBefore: 60,
                scoreAfter: 72,
                responseTimeMs: 3200,
                hintUsed: false,
                nextReviewAt: new Date(Date.now() + 3 * 86400000).toISOString(),
                nextReviewScheduled: false,
              })
            }
          >
            FeedbackBar ok
          </Button>
          <Button
            onClick={() =>
              setFeedback({
                correct: false,
                skill: "spelling",
                xpGained: 2,
                scoreBefore: 27,
                scoreAfter: 22,
                errorType: "spelling_error",
                correctAnswer: "latency",
                responseTimeMs: 9400,
                hintUsed: true,
              })
            }
          >
            FeedbackBar sai
          </Button>
        </div>
        <RatingButtons
          onRate={setRated}
          intervals={{ 1: "10 phút", 2: "1 ngày", 3: "3 ngày", 4: "8 ngày" }}
          suggested={3}
          hotkeys={false}
        />
        {rated && <p className={styles.muted}>Đã chọn mức {rated}</p>}
        {feedback && <FeedbackBar result={feedback} onContinue={() => setFeedback(null)} />}
      </Section>

      <p className={styles.muted}>
        <Icon as={Star} size={14} /> Phím: 1–4 chọn đáp án, Enter tiếp tục, Ctrl+K tìm kiếm.
      </p>
    </div>
  );
}
