import { useState } from "react";
import { History } from "lucide-react";
import { Button, ConfirmDialog } from "../../components";
import { useToast } from "../../context/ToastContext";
import { useLibrary } from "../../lib/library";
import { pluralize } from "../../lib/format";

export function ClearHistoryButton() {
  const { recent, clearRecent } = useLibrary();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" icon={History} disabled={!recent.length} onClick={() => setOpen(true)}>Clear history</Button>
      <ConfirmDialog
        open={open}
        title="Clear recently viewed?"
        message={`This removes ${pluralize(recent.length, "app")} from your history on this device. Your downloads and wishlist stay.`}
        confirmLabel="Clear history"
        tone="danger"
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          clearRecent();
          setOpen(false);
          toast("Recently viewed cleared", { tone: "success" });
        }}
      />
    </>
  );
}
