import { useState } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { errorMessage } from "../api";

export function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", tone, onConfirm, onCancel, confirmDisabled = false, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function handleConfirm() {
    setBusy(true);
    setError("");
    try {
      await onConfirm?.();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  function handleCancel() {
    if (busy) return;
    setError("");
    onCancel?.();
  }
  const footer = (
    <>
      <Button variant="ghost" onClick={handleCancel} disabled={busy}>{cancelLabel}</Button>
      <Button variant={tone === "danger" ? "danger" : "primary"} onClick={handleConfirm} loading={busy} disabled={confirmDisabled}>{confirmLabel}</Button>
    </>
  );
  return (
    <Modal open={open} onClose={handleCancel} title={title} description={message} size="sm" variant="sheet" footer={footer}>
      {children}
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </Modal>
  );
}
