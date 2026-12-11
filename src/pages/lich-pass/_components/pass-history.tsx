import { useState } from "react";
import { Ban, FilterX, Pencil, Search } from "lucide-react";
import { useSavedFilters } from "@/hooks/use-saved-filters.ts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Card } from "@/components/ui/card.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import Pager, { usePaged } from "@/components/pager.tsx";
import DriverPicker from "@/components/driver-picker.tsx";
import ConfirmDialog, { diffFields, type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import { useStore } from "@/lib/store.tsx";
import { fmtDate, fmtPoints } from "@/lib/scores.ts";
import type { PassTx } from "@/lib/types.ts";

export default function PassHistory() {
  const { passes, drivers, updatePass } = useStore();
  const { filters, set, reset, active } = useSavedFilters("lich-pass", {
    q: "", status: "all", from: "", to: "", driverId: "", minPts: "", maxPts: "",
  });
  const { q, status, from, to, driverId, minPts, maxPts } = filters;
  const min = minPts === "" ? null : Number(minPts);
  const max = maxPts === "" ? null : Number(maxPts);
  const [editing, setEditing] = useState<PassTx | null>(null);
  const [cancelling, setCancelling] = useState<PassTx | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const dr = (id: string) => drivers.find((d) => d.id === id);
  const term = q.trim().toLowerCase();
  const rows = passes
    .filter((p) => (status === "all" ? true : status === "cancelled" ? p.cancelled : !p.cancelled))
    .filter((p) => (!from || p.date >= from) && (!to || p.date <= to))
    .filter((p) => !driverId || p.passerId === driverId || p.receiverId === driverId)
    .filter((p) => (min === null || p.points >= min) && (max === null || p.points <= max))
    .filter((p) => {
      if (!term) return true;
      const a = dr(p.passerId);
      const b = dr(p.receiverId);
      return [a?.code, a?.zaloName, a?.fullName, b?.code, b?.zaloName, b?.fullName, p.content].some((s) =>
        s?.toLowerCase().includes(term),
      );
    })
    .sort((x, y) => y.date.localeCompare(x.date));
  const paged = usePaged(rows, 10);
  const label = (id: string) => `${dr(id)?.code} - ${dr(id)?.zaloName}`;

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-col gap-2 border-b p-4 sm:flex-row sm:flex-wrap">
        <div className="relative flex-1 sm:min-w-56">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Tìm tài xế, nội dung..." value={q} onChange={(e) => set({ q: e.target.value })} />
        </div>
        <div className="sm:w-56">
          <DriverPicker value={driverId} onChange={(id) => set({ driverId: id })} placeholder="Lọc theo tài xế..." />
        </div>
        <Input type="date" className="sm:w-40" value={from} onChange={(e) => set({ from: e.target.value })} aria-label="Từ ngày" />
        <Input type="date" className="sm:w-40" value={to} onChange={(e) => set({ to: e.target.value })} aria-label="Đến ngày" />
        <Input type="number" step="0.25" className="sm:w-28" placeholder="Điểm từ" value={minPts} onChange={(e) => set({ minPts: e.target.value })} />
        <Input type="number" step="0.25" className="sm:w-28" placeholder="Điểm đến" value={maxPts} onChange={(e) => set({ maxPts: e.target.value })} />
        <Select value={status} onValueChange={(v) => set({ status: v })}>
          <SelectTrigger className="sm:w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả</SelectItem>
            <SelectItem value="active">Hợp lệ</SelectItem>
            <SelectItem value="cancelled">Đã hủy</SelectItem>
          </SelectContent>
        </Select>
        {active && (
          <Button variant="ghost" onClick={reset}>
            <FilterX className="size-4" /> Xóa lọc
          </Button>
        )}
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ngày</TableHead>
              <TableHead>Người Pass</TableHead>
              <TableHead>Người Nhận</TableHead>
              <TableHead className="text-right">Điểm</TableHead>
              <TableHead>Nội dung</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.rows.map((p) => (
              <TableRow key={p.id} className={p.cancelled ? "opacity-50" : ""}>
                <TableCell>{fmtDate(p.date)}</TableCell>
                <TableCell className="whitespace-nowrap">{label(p.passerId)}</TableCell>
                <TableCell className="whitespace-nowrap">{label(p.receiverId)}</TableCell>
                <TableCell className="text-right font-semibold">{fmtPoints(p.points)}</TableCell>
                <TableCell className="max-w-64 truncate">{p.content}</TableCell>
                <TableCell>
                  <Badge variant={p.cancelled ? "destructive" : "secondary"}>
                    {p.cancelled ? "Đã hủy" : "Hợp lệ"}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {!p.cancelled && (
                    <>
                      <Button variant="ghost" size="icon" onClick={() => setEditing(p)}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setCancelling(p)}>
                        <Ban className="size-4 text-destructive" />
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {paged.rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  Không có giao dịch
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <Pager {...paged} />
      {editing && (
        <EditDialog
          key={editing.id}
          tx={editing}
          onClose={() => setEditing(null)}
          onSave={(patch) => {
            const changes = diffFields(
              { passerId: "Người Pass", receiverId: "Người Nhận", points: "Điểm", date: "Ngày", content: "Nội dung" },
              editing,
              { ...editing, ...patch },
              (k, v) => (k === "passerId" || k === "receiverId" ? label(String(v)) : k === "date" ? fmtDate(String(v)) : String(v ?? "")),
            );
            if (changes.length === 0) {
              toast.info("Không có thay đổi nào để lưu");
              setEditing(null);
              return;
            }
            setConfirm({
              title: "Bạn có chắc chắn muốn lưu các thay đổi này không?",
              changes,
              cancelLabel: "Quay lại chỉnh sửa",
              confirmLabel: "Xác nhận lưu",
              onConfirm: async () => {
                if (!(await updatePass(editing.id, patch))) return;
                toast.success("Đã cập nhật giao dịch");
                setConfirm(null);
                setEditing(null);
              },
            });
          }}
        />
      )}
      <AlertDialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy giao dịch này?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelling && `${fmtDate(cancelling.date)}: ${label(cancelling.passerId)} → ${label(cancelling.receiverId)}, ${fmtPoints(cancelling.points)} điểm. `}
              Điểm của cả hai tài xế sẽ được tính lại như chưa từng có giao dịch. Giao dịch vẫn được giữ trong lịch sử với trạng thái "Đã hủy".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (cancelling && !(await updatePass(cancelling.id, { cancelled: true }))) return;
                toast.success("Đã hủy giao dịch");
                setCancelling(null);
              }}
            >
              Hủy giao dịch
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </Card>
  );
}

function EditDialog({
  tx,
  onClose,
  onSave,
}: {
  tx: PassTx;
  onClose: () => void;
  onSave: (p: Partial<PassTx>) => void;
}) {
  const [f, setF] = useState(tx);
  const valid = f.passerId && f.receiverId && f.passerId !== f.receiverId && f.points > 0;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sửa giao dịch Pass</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Người PASS</Label>
            <DriverPicker value={f.passerId} onChange={(id) => setF({ ...f, passerId: id })} excludeId={f.receiverId} />
          </div>
          <div className="space-y-1.5">
            <Label>Người NHẬN</Label>
            <DriverPicker value={f.receiverId} onChange={(id) => setF({ ...f, receiverId: id })} excludeId={f.passerId} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Điểm</Label>
              <Input type="number" step="0.25" value={f.points} onChange={(e) => setF({ ...f, points: parseFloat(e.target.value) || 0 })} />
            </div>
            <div className="space-y-1.5">
              <Label>Ngày</Label>
              <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Nội dung</Label>
            <Input value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={!valid} onClick={() => onSave(f)}>
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
