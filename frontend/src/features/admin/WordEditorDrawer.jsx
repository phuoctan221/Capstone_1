import { useEffect, useState } from "react";
import { CircleCheck, Sparkles, TriangleAlert } from "lucide-react";
import Drawer from "../../components/ui/Drawer";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Textarea from "../../components/ui/Textarea";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import Callout from "../../components/ui/Callout";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { useToast } from "../../components/ui/Toast";
import { CEFR_LEVELS, DOMAIN_META, DOMAIN_ORDER, SKILL_META, SKILL_ORDER } from "../../components/learning/meta";
import { createAdminVocabulary, deleteAdminVocabulary, updateAdminVocabulary } from "../../services/adminService";
import { generateWithAI } from "../../services/vocabularyService";
import { normalizeApiError } from "../../lib/errors";
import styles from "./admin.module.css";

const POS = ["noun", "verb", "adjective", "adverb", "phrase", "preposition", "conjunction", "pronoun"];
const EMPTY = {
  word: "",
  part_of_speech: "noun",
  level: "A1",
  phonetic: "",
  domain: "general",
  meaning: "",
  example: "",
  synonyms: "",
};

const containsWord = (sentence, word) => {
  if (!sentence.trim() || !word.trim()) return false;
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}])${escaped}(?![\\p{L}])`, "iu").test(sentence);
};

/**
 * SCR-25 Word editor (drawer, 560 px). Create or edit one shared vocabulary item.
 * @param {{ open: boolean, word: object|null, onClose: () => void, onSaved: () => void }} props
 */
export default function WordEditorDrawer({ open, word, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setFailure(null);
    setForm(
      word
        ? {
            word: word.word || "",
            part_of_speech: word.part_of_speech || "noun",
            level: word.level || "A1",
            phonetic: word.phonetic || "",
            domain: word.domain || "general",
            meaning: word.meaning || "",
            example: word.example || "",
            synonyms: (word.synonyms || []).join(", "),
          }
        : EMPTY,
    );
  }, [open, word]);

  const set = (key) => (event) => {
    setForm((old) => ({ ...old, [key]: event.target.value }));
    setErrors((old) => ({ ...old, [key]: undefined }));
  };

  const exampleOk = containsWord(form.example, form.word);
  const skills = new Set(word?.exercise_skills || []);
  const checks = [
    {
      skill: "meaning",
      ok: skills.has("meaning"),
      note: "Cần ít nhất 2 nghĩa khác nhau trong cùng bài để tạo 4 lựa chọn.",
    },
    {
      skill: "spelling",
      ok: skills.has("spelling") || (!word && form.word && form.meaning),
      note: "Cần có từ và nghĩa.",
    },
    {
      skill: "context",
      ok: skills.has("context") || (!word && exampleOk),
      note: "Câu ví dụ phải chứa đúng từ này để tạo chỗ trống.",
    },
  ];

  const suggest = async () => {
    if (!form.word.trim()) {
      setErrors({ word: "Nhập từ trước khi dùng gợi ý AI." });
      return;
    }
    setAiBusy(true);
    try {
      const data = await generateWithAI(form.word.trim());
      setForm((old) => ({
        ...old,
        phonetic: old.phonetic || data.phonetic || "",
        part_of_speech:
          data.part_of_speech && POS.includes(data.part_of_speech) ? data.part_of_speech : old.part_of_speech,
        meaning: old.meaning || data.meaning || "",
        example: old.example || data.example || "",
        synonyms: old.synonyms || (data.synonyms || []).join(", "),
      }));
      toast.show({ tone: "info", message: "Đã điền gợi ý AI vào các ô còn trống. Kiểm tra lại trước khi lưu." });
    } catch (err) {
      toast.show({ tone: "bad", message: normalizeApiError(err).message });
    } finally {
      setAiBusy(false);
    }
  };

  const save = async () => {
    const next = {};
    if (!form.word.trim()) next.word = "Nhập từ tiếng Anh.";
    if (!form.meaning.trim()) next.meaning = "Nhập nghĩa tiếng Việt.";
    if (form.example.trim() && !exampleOk) next.example = `Câu ví dụ cần chứa đúng từ “${form.word.trim()}”.`;
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    setFailure(null);
    const payload = {
      word: form.word.trim(),
      part_of_speech: form.part_of_speech,
      level: form.level,
      phonetic: form.phonetic.trim(),
      domain: form.domain,
      topic: form.domain,
      meaning: form.meaning.trim(),
      example: form.example.trim(),
      synonyms: form.synonyms
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (word) await updateAdminVocabulary(word.id, payload);
      else await createAdminVocabulary(payload);
      toast.show({ tone: "ok", message: word ? `Đã lưu “${payload.word}”.` : `Đã thêm “${payload.word}”.` });
      onSaved();
    } catch (err) {
      setFailure(normalizeApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setDeleteError(null);
    try {
      await deleteAdminVocabulary(word.id);
      toast.show({ tone: "ok", message: `Đã xóa “${word.word}”.` });
      setConfirmDelete(false);
      onSaved();
    } catch (err) {
      setDeleteError(normalizeApiError(err).message);
      throw err;
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={word ? "Sửa từ vựng" : "Thêm từ vựng"}
      subtitle={word ? word.word : "Từ mới vào kho dùng chung"}
      footer={
        <>
          {word && (
            <Button variant="dangerOutline" onClick={() => setConfirmDelete(true)} style={{ marginRight: "auto" }}>
              Xóa từ
            </Button>
          )}
          <Button onClick={onClose}>Hủy</Button>
          <Button variant="primary" onClick={save} loading={saving}>
            {word ? "Lưu thay đổi" : "Thêm vào kho"}
          </Button>
        </>
      }
    >
      <div className={styles.formGrid}>
        <Input
          label="Từ (tiếng Anh)"
          value={form.word}
          onChange={set("word")}
          error={errors.word}
          lang="en"
          className={styles.full}
          autoFocus
        />
        <Select
          label="Từ loại"
          value={form.part_of_speech}
          onChange={set("part_of_speech")}
          options={POS.map((value) => ({ value, label: value }))}
        />
        <Select
          label="Cấp độ CEFR"
          value={form.level}
          onChange={set("level")}
          options={CEFR_LEVELS.map((value) => ({ value, label: value }))}
        />
        <Input
          label="Phiên âm IPA"
          value={form.phonetic}
          onChange={set("phonetic")}
          placeholder="/ˈleɪtənsi/"
          optional
        />
        <Select
          label="Lĩnh vực"
          value={form.domain}
          onChange={set("domain")}
          options={DOMAIN_ORDER.map((id) => ({ value: id, label: DOMAIN_META[id].label }))}
        />
        <Input
          label="Nghĩa tiếng Việt"
          value={form.meaning}
          onChange={set("meaning")}
          error={errors.meaning}
          className={styles.full}
        />
        <Textarea
          label="Câu ví dụ"
          value={form.example}
          onChange={set("example")}
          error={errors.example}
          help={!errors.example ? "Câu phải chứa đúng từ để tạo câu hỏi Ngữ cảnh." : null}
          optional
          lang="en"
          className={styles.full}
        />
        <Input
          label="Từ đồng nghĩa"
          value={form.synonyms}
          onChange={set("synonyms")}
          help="Cách nhau bằng dấu phẩy."
          optional
          lang="en"
          className={styles.full}
        />
      </div>
      <Button size="sm" variant="ghost" iconLeft={<Icon as={Sparkles} size={16} />} onClick={suggest} loading={aiBusy}>
        Gợi ý nội dung bằng AI
      </Button>

      <section aria-labelledby="checks-title">
        <h3 id="checks-title" className={styles.sectionTitle}>
          Câu hỏi được tạo {word ? `(${skills.size}/3)` : "(dự kiến)"}
        </h3>
        <ul className={styles.checks}>
          {SKILL_ORDER.map((skill) => {
            const item = checks.find((c) => c.skill === skill);
            return (
              <li key={skill}>
                <Icon
                  as={item.ok ? CircleCheck : TriangleAlert}
                  size={16}
                  className={item.ok ? styles.okIcon : styles.warnIcon}
                />
                <span>
                  <b>{SKILL_META[skill].label}</b> — {item.ok ? "Hợp lệ" : "Cần xem lại"}
                  {!item.ok && <span className={styles.sub}>{item.note}</span>}
                </span>
              </li>
            );
          })}
        </ul>
        <p className={styles.muted}>Ngân hàng câu hỏi được tạo khi học viên mở phiên học của bài chứa từ này.</p>
      </section>

      {failure && (
        <Callout tone="bad" live>
          {failure}
        </Callout>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={`Xóa “${word?.word}” khỏi kho?`}
        description="Xóa cứng: câu hỏi và tiến độ học của mọi học viên với từ này cũng bị xóa. Chỉ dùng khi từ bị nhập sai; hãy sửa nội dung nếu có thể."
        confirmLabel="Xóa vĩnh viễn"
        requireText={word?.word}
        requireLabel="Nhập lại từ để xác nhận"
        error={deleteError}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={remove}
      />
    </Drawer>
  );
}
