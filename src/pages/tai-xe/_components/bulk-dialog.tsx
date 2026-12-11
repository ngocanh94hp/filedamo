import { useState } from "react";
import { useDataMutation as useMutation, useDataQuery as useQuery } from "@/lib/data-api";
import { toast } from "sonner";
import { api } from "@/lib/data-api";
import type { Id } from "@/lib/ids";
import { Button } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { useStore } from "@/lib/store.tsx";
import type { Driver } from "@/lib/types.ts";

export type BulkAction = "activate" | "deactivate" | "delete";

const TITLES: Record<BulkAction, string> = {
  activate: "Bật hoạt động",
  deactivate: "Ngừng hoạt động",
  delete: "Xóa tài xế đã chọn",
};

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Có lỗi xảy ra, vui lòng thử lại");

function DriverList({ items, label }: { items: Driver[]; label: string }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{label} ({items.length})</p>
      <ul className="max-h-40 overflow-y-auto rounded-md border p-2 text-sm">
        {items.map((d) => (
          <li key={d.id} className="truncate"><b>{d.code}</b> - {d.zaloName}</li>
        ))}
      </ul>
    </div>
  );
}

export default function BulkDialog({
  action, selected, onClose, onDone,
}: { action: BulkAction | null; selected: Driver[]; onClose: () => void; onDone: () => void }) {
  const { config } = useStore();
  const setStatus = useMutation(api.drivers.bulkSetStatus);
  const bulkDelete = useMutation(api.drivers.bulkDelete);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);

  const ids = selected.map((d) => d.id as Id<"drivers">);
  const check = useQuery(api.drivers.deletionCheck, action === "delete" && ids.length ? { driverIds: ids } : "skip");

  const inactiveStatus = config.statuses.find((s) => s !== config.activeStatus && /ng[ưu]ng/i.test(s)) ?? config.statuses.find((s) => s !== config.activeStatus) ?? "";
  const target = action === "activate" ? config.activeStatus : inactiveStatus;
  const willChange = selected.filter((d) => d.status !== target);
  const skipped = selected.filter((d) => d.status === target);
  const deletable = check ? selected.filter((d) => check.deletable.includes(d.id as Id<"drivers">)) : [];
  const blocked = check ? selected.filter((d) => check.blocked.includes(d.id as Id<"drivers">)) : [];

  const affected = action === "delete" ? deletable.length : willChange.length;
  const needWord = action === "delete";
  const canConfirm = !busy && affected > 0 && (!needWord || confirmText.trim().toUpperCase() === "XOA");

  const close = () => {
    setConfirmText("");
    onClose();
  };

  const run = async () => {
    if (!action) return;
    setBusy(true);
    try {
      if (action === "delete") {
        // Chỉ gửi đúng các tài xế đủ điều kiện mà Admin đã thấy và xác nhận
        const r = await bulkDelete({ driverIds: deletable.map((d) => d.id as Id<"drivers">) });
        toast.success(`Đã xóa ${r} tài xế${""}`);
      } else {
        const r = await setStatus({ driverIds: willChange.map((d) => d.id as Id<"drivers">), status: target });
        toast.success(`Đã chuyển ${r} tài xế sang "${target}"`);
      }
      onDone();
      close();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!action} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{action ? TITLES[action] : ""}</DialogTitle>
          <DialogDescription>
            Đã chọn {selected.length} tài xế · Ảnh hưởng thực tế: {action === "delete" && !check ? "..." : affected}
          </DialogDescription>
        </DialogHeader>
        {action === "delete" ? (
          check === undefined ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <div className="space-y-3">
              <DriverList items={deletable} label="Sẽ bị xóa vĩnh viễn" />
              <DriverList items={blocked} label="Không thể xóa vì đã có Pass hoặc điều chỉnh điểm" />
              {blocked.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Với nhóm này, hãy dùng "Ngừng hoạt động": giữ nguyên mã, lịch sử và điểm.
                </p>
              )}
              {deletable.length > 0 && (
                <div className="space-y-1.5 rounded-md border border-destructive/40 bg-destructive/5 p-3">
                  <p className="text-sm">Hành động này không thể hoàn tác. Gõ <b>XOA</b> để xác nhận.</p>
                  <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="XOA" />
                </div>
              )}
            </div>
          )
        ) : (
          <div className="space-y-3">
            <DriverList items={willChange} label={`Sẽ chuyển sang "${target}"`} />
            <DriverList items={skipped} label="Bỏ qua (đã ở trạng thái này)" />
            <p className="text-sm text-muted-foreground">
              {action === "deactivate"
                ? "Giữ nguyên mã, hồ sơ, lịch sử Pass và điểm. Tài xế ngừng hoạt động không được chọn khi tạo Pass mới."
                : "Không tạo mã mới, không tạo hồ sơ mới và không đặt lại điểm."}
            </p>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={close}>Hủy</Button>
          <Button variant={action === "delete" ? "destructive" : "default"} disabled={!canConfirm} onClick={run}>
            Xác nhận
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
