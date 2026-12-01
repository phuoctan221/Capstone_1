import { useEffect, useRef, useState } from "react";
import Modal from "./Modal";
import Button from "./Button";
import Input from "./Input";

/**
 * Confirmation for destructive or irreversible actions.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {any} props.title
 * @param {any} [props.description]
 * @param {string} [props.confirmLabel='Xác nhận']
 * @param {string} [props.cancelLabel='Hủy']
 * @param {'danger'|'primary'} [props.tone='danger']
 * @param {() => (void|Promise<any>)} props.onConfirm A promise keeps the dialog open with a
 *   loading button until it settles; a rejection keeps it open (show the error via `error`).
 * @param {() => void} props.onCancel
 * @param {string} [props.requireText] The user must type this exact text to enable confirm.
 * @param {string} [props.requireLabel] Label for that field.
 * @param {any} [props.error] Error message shown above the buttons.
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  tone = "danger",
  onConfirm,
  onCancel,
  requireText,
  requireLabel,
  error,
  children,
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef(null);

  useEffect(() => {
    if (open) setTyped("");
  }, [open]);

  const blocked = Boolean(requireText) && typed.trim() !== requireText;

  const confirm = async () => {
    if (blocked || busy) return;
    try {
      setBusy(true);
      await onConfirm();
    } catch {
      // The caller shows the error through `error`; keep the dialog open.
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onCancel}
      title={title}
      description={description}
      role="alertdialog"
      initialFocus={requireText ? undefined : cancelRef}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={confirm}
            loading={busy}
            disabled={blocked}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {requireText && (
        <Input
          label={requireLabel || `Nhập "${requireText}" để xác nhận`}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      )}
      {error && (
        <p role="alert" style={{ color: "var(--danger-text)", fontSize: 13 }}>
          {error}
        </p>
      )}
    </Modal>
  );
}
