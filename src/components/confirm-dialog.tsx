import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";

export type Change = { label: string; from: string; to: string };

// Chỉ giữ các trường có thay đổi thực tế (so sánh sau khi chuẩn hóa chuỗi)
export function diffFields<T extends Record<string, unknown>>(
  labels: Partial<Record<keyof T, string>>,
  before: T,
  after: T,
  format: (key: keyof T, value: unknown) => string = (_k, v) => String(v ?? ""),
): Change[] {
  const out: Change[] = [];
  for (const key of Object.keys(labels) as (keyof T)[]) {
    const from = format(key, before[key]).trim();
    const to = format(key, after[key]).trim();
    if (from !== to) out.push({ label: labels[key] ?? String(key), from, to });
  }
  return out;
}

export type ConfirmRequest = {
  title: string;
  description?: string;
  changes?: Change[];
  details?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<unknown> | unknown;
};

// Hộp thoại xác nhận dùng chung. Hủy/quay lại không làm mất dữ liệu đang nhập ở hộp thoại bên dưới.
export default function ConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!request || busy) return;
    setBusy(true);
    try {
      await request.onConfirm();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{request?.title}</DialogTitle>
          {request?.description && <DialogDescription>{request.description}</DialogDescription>}
        </DialogHeader>
        {request?.changes && request.changes.length > 0 && (
          <ul className="space-y-2 rounded-md border p-3 text-sm">
            {request.changes.map((c) => (
              <li key={c.label}>
                <p className="font-medium">{c.label}</p>
                <p className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                  <span className="break-all line-through">{c.from || "(trống)"}</span>
                  <ArrowRight className="size-3.5 shrink-0" />
                  <span className="break-all font-medium text-foreground">{c.to || "(trống)"}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
        {request?.details}
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={onClose}>{request?.cancelLabel ?? "Hủy"}</Button>
          <Button variant={request?.destructive ? "destructive" : "default"} disabled={busy} onClick={run}>
            {request?.confirmLabel ?? "Xác nhận"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
