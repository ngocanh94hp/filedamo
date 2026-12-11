import { useState } from "react";
import { useDataMutation as useMutation } from "@/lib/data-api";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/data-api";
import type { Id } from "@/lib/ids";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { DialogFooter } from "@/components/ui/dialog.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import ConfirmDialog, { type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import { fmtDateTime } from "@/lib/scores.ts";

const FIELDS = [
  ["fullName", "Họ và tên"], ["zaloName", "Tên Zalo"], ["birthYear", "Năm sinh"], ["address", "Địa chỉ"],
  ["phone", "Số điện thoại"], ["plate", "Biển số"], ["vehicleType", "Loại xe"], ["vehicleColor", "Màu xe"], ["seats", "Số chỗ"],
] as const;
type Key = (typeof FIELDS)[number][0];
type Values = Record<Key, string>;

export type ChangeReg = {
  _id: Id<"driver_registrations">;
  status: "pending" | "approved" | "rejected";
  requestType?: "new" | "reactivate" | "update";
  createdAt: string;
  processedByName?: string;
  processedAt?: string;
  rejectReason?: string;
  warnings: string[];
  birthYear?: string;
  address?: string;
  current: (Values & { driverId: Id<"drivers">; matchedBy: string[]; driverCode: string; status: string; isActive: boolean }) | null;
} & Omit<Values, "birthYear" | "address">;

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Có lỗi xảy ra, vui lòng thử lại");

type Mode = "keep" | "update";

export default function ChangeRequest({ reg, onClose, onNotSame }: { reg: ChangeReg; onClose: () => void; onNotSame: () => void }) {
  const approve = useMutation(api.registrations.approveChange);
  const reject = useMutation(api.registrations.reject);
  const cur = reg.current;
  const pending = reg.status === "pending";
  const [mode, setMode] = useState<Mode>("keep");
  const [sameOk, setSameOk] = useState(false);
  const isUpdate = mode === "update";
  const [f, setF] = useState<Values>(() => Object.fromEntries(FIELDS.map(([k]) => [k, reg[k] ?? ""])) as Values);
  const changed = (k: Key) => !!cur && (cur[k] ?? "").trim() !== f[k].trim();
  const [apply, setApply] = useState<Set<Key>>(() => new Set(FIELDS.map(([k]) => k).filter((k) => (cur?.[k] ?? "").trim() !== (reg[k] ?? "").trim())));
  const [reactivate, setReactivate] = useState(!!cur && !cur.isActive);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
      setConfirm(null);
      onClose();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const askApprove = () => {
    if (!cur) return;
    const fields = isUpdate ? FIELDS.filter(([k]) => apply.has(k) && changed(k)) : [];
    const changes: { label: string; from: string; to: string }[] = fields.map(([k, label]) => ({ label, from: cur?.[k] ?? "", to: f[k] }));
    if (reactivate && cur && !cur.isActive) changes.push({ label: "Trạng thái", from: cur.status, to: "Đang hoạt động" });
    if (isUpdate && fields.length === 0 && changes.length === 0) {
      toast.info("Chưa chọn trường nào để cập nhật. Hãy chọn trường cần cập nhật hoặc dùng \"Giữ thông tin cũ\".");
      return;
    }
    setConfirm({
      title: isUpdate ? `Cập nhật hồ sơ tài xế ${cur.driverCode} và duyệt?` : `Giữ thông tin cũ của tài xế ${cur.driverCode} và duyệt?`,
      description: isUpdate
        ? "Chỉ cập nhật các trường dưới đây. Giữ nguyên mã tài xế, lịch sử Pass, số dư và điều chỉnh điểm. Không tạo hồ sơ mới."
        : `Không ghi đè thông tin nào của hồ sơ cũ. Không tạo hồ sơ mới, giữ nguyên mã, điểm và lịch sử.${changes.length ? "" : " Trạng thái giữ nguyên."}`,
      changes,
      confirmLabel: "Xác nhận phê duyệt",
      onConfirm: () =>
        run(
          () => approve({ registrationId: reg._id, driverId: cur.driverId, mode, reactivate: reactivate && !!cur && !cur.isActive, applyFields: fields.map(([k]) => k), ...f }),
          "Đã phê duyệt yêu cầu",
        ),
    });
  };

  if (!cur) return <p className="text-sm text-muted-foreground">Hồ sơ tài xế không còn tồn tại.</p>;

  if (rejecting) {
    return (
      <>
        <div className="space-y-2">
          <Label>Lý do từ chối</Label>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ví dụ: Không xác minh được chủ số điện thoại" />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setRejecting(false)}>Quay lại</Button>
          <Button variant="destructive" onClick={() => run(() => reject({ registrationId: reg._id, reason }), "Đã từ chối yêu cầu")}>Xác nhận từ chối</Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Badge>Hồ sơ đã tồn tại</Badge>
        <span className="text-sm">Tài xế <b>{cur.driverCode}</b> · trạng thái hiện tại: <b>{cur.status}</b></span>
        <span className="text-xs text-muted-foreground">Gửi lúc {fmtDateTime(reg.createdAt)}</span>
      </div>
      {pending && (
        <div className="space-y-1 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          <p className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" /> Đăng ký này trùng {cur.matchedBy.join(", ") || "hồ sơ"} với tài xế đã có. Hãy liên hệ tài xế qua Zalo hoặc điện thoại để xác nhận đúng người trước khi duyệt.</p>
          {reg.warnings.filter((w) => !w.includes(cur.driverCode)).map((w) => (
            <p key={w} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" /> {w}</p>
          ))}
        </div>
      )}
      {pending && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={mode === "keep" ? "default" : "secondary"} onClick={() => setMode("keep")}>Giữ thông tin cũ và duyệt</Button>
          <Button size="sm" variant={mode === "update" ? "default" : "secondary"} onClick={() => setMode("update")}>Cập nhật thông tin mới và duyệt</Button>
        </div>
      )}
      {isUpdate ? (
        <div className="space-y-2">
          <div className="hidden grid-cols-[1.5rem_8rem_1fr_1fr] gap-2 text-xs font-medium text-muted-foreground sm:grid">
            <span /><span>Trường</span><span>Hiện tại</span><span>Đề xuất (có thể chỉnh)</span>
          </div>
          {FIELDS.map(([k, label]) => {
            const diff = changed(k);
            return (
              <div key={k} className={`grid items-center gap-2 rounded-md p-1.5 sm:grid-cols-[1.5rem_8rem_1fr_1fr] ${diff ? "bg-amber-500/10" : ""}`}>
                <Checkbox disabled={!pending || !diff} checked={apply.has(k) && diff} onCheckedChange={(c) => setApply((p) => { const n = new Set(p); if (c === true) n.add(k); else n.delete(k); return n; })} aria-label={`Áp dụng ${label}`} />
                <span className="text-sm font-medium">{label}{diff && <Badge className="ml-1 bg-amber-500 text-white hover:bg-amber-500">Sửa</Badge>}</span>
                <span className="break-all text-sm text-muted-foreground">{cur[k] || "(trống)"}</span>
                <Input value={f[k]} disabled={!pending} onChange={(e) => setF((p) => ({ ...p, [k]: e.target.value }))} />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-1">
          <div className="hidden grid-cols-[8rem_1fr_1fr] gap-2 text-xs font-medium text-muted-foreground sm:grid">
            <span>Trường</span><span>Hồ sơ cũ (giữ nguyên)</span><span>Vừa đăng ký</span>
          </div>
          {FIELDS.map(([k, label]) => {
            const diff = (cur[k] ?? "").trim() !== (reg[k] ?? "").trim();
            return (
              <div key={k} className={`grid gap-2 rounded-md p-1.5 text-sm sm:grid-cols-[8rem_1fr_1fr] ${diff ? "bg-amber-500/10" : ""}`}>
                <span className="font-medium">{label}{diff && <Badge className="ml-1 bg-amber-500 text-white hover:bg-amber-500">Khác</Badge>}</span>
                <span className="break-all">{cur[k] || "(trống)"}</span>
                <span className="break-all text-muted-foreground">{reg[k] || "(trống)"}</span>
              </div>
            );
          })}
        </div>
      )}
      {pending && !cur.isActive && (
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={reactivate} onCheckedChange={(c) => setReactivate(c === true)} />
          Bật lại trạng thái "Đang hoạt động" (hiện đang "{cur.status}")
        </label>
      )}
      {pending && cur.isActive && (
        <p className="text-sm text-muted-foreground">Tài xế đang hoạt động, trạng thái sẽ được giữ nguyên.</p>
      )}
      {pending && (
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <Checkbox checked={sameOk} onCheckedChange={(c) => setSameOk(c === true)} />
          Tôi đã xác nhận đây đúng là tài xế {cur.driverCode}
        </label>
      )}
      {!pending && (
        <p className="text-sm text-muted-foreground">
          {reg.status === "approved" ? "Đã duyệt" : "Đã từ chối"} bởi {reg.processedByName} lúc {reg.processedAt ? fmtDateTime(reg.processedAt) : ""}
          {reg.rejectReason ? ` · Lý do: ${reg.rejectReason}` : ""}
        </p>
      )}
      {pending && (
        <DialogFooter>
          <Button variant="destructive" onClick={() => setRejecting(true)}>TỪ CHỐI</Button>
          <Button variant="secondary" onClick={onNotSame}>Không phải người này (tạo tài xế mới)</Button>
          <Button disabled={!sameOk} onClick={askApprove}>PHÊ DUYỆT</Button>
        </DialogFooter>
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
