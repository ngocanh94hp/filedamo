import { useState } from "react";
import { useDataMutation as useMutation, useDataQuery as useQuery } from "@/lib/data-api";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/data-api";
import type { Id } from "@/lib/ids";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import ConfirmDialog, { diffFields, type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import CodeField from "@/components/code-field.tsx";
import { useCodeCheck } from "@/hooks/use-code-check.ts";
import { useStore } from "@/lib/store.tsx";
import { fmtDateTime } from "@/lib/scores.ts";
import ChangeRequest from "./change-request.tsx";

type Detail = NonNullable<ReturnType<typeof useDetail>>;
const useDetail = (id: Id<"driver_registrations"> | null) => useQuery(api.registrations.detail, id ? { registrationId: id } : "skip");

type Form = {
  fullName: string; zaloName: string; phone: string; plate: string; birthYear: string; address: string;
  vehicleType: string; vehicleColor: string; seats: string; driverCode: string; memberType: string;
};

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Có lỗi xảy ra, vui lòng thử lại");

function NewBadge({ show }: { show: boolean }) {
  return show ? <Badge className="ml-2 bg-amber-500 text-white hover:bg-amber-500">Thông tin mới</Badge> : null;
}

function Body({ reg, onClose }: { reg: Detail; onClose: () => void }) {
  const { drivers, config } = useStore();
  const approve = useMutation(api.registrations.approve);
  const reject = useMutation(api.registrations.reject);
  const pending = reg.status === "pending";
  const [mode, setMode] = useState<"view" | "reject">("view");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  // Mã gợi ý: số lớn nhất hiện có + 1
  const suggest = () => {
    const max = drivers.reduce((m, d) => Math.max(m, parseInt(d.code.replace(/\D/g, "")) || 0), 0);
    return `TX${String(max + 1).padStart(3, "0")}`;
  };
  const [f, setF] = useState<Form>({
    fullName: reg.fullName, zaloName: reg.zaloName, phone: reg.phone, plate: reg.plate, birthYear: reg.birthYear ?? "", address: reg.address ?? "",
    vehicleType: reg.vehicleType, vehicleColor: reg.vehicleColor, seats: reg.seats,
    driverCode: suggest(), memberType: config.memberTypes[0] ?? "",
  });
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const codeCheck = useCodeCheck(f.driverCode, undefined, !pending);
  const codeBad = codeCheck.state !== "ok";
  const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  const isNew = (list: string[], v: string) => !list.some((x) => norm(x) === norm(v));

  const run = async (fn: () => Promise<unknown>, okMsg: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      toast.success(okMsg);
      onClose();
    } catch (e) {
      toast.error(errMsg(e));
      codeCheck.recheck(); // trùng mã lúc lưu: cảnh báo hiện ngay dưới ô mã
    } finally {
      setBusy(false);
    }
  };

  const askApprove = () => {
    const edited = diffFields<Form>(
      { fullName: "Họ và tên", zaloName: "Tên Zalo", birthYear: "Năm sinh", address: "Địa chỉ", phone: "Số điện thoại", plate: "Biển số", vehicleType: "Loại xe", vehicleColor: "Màu xe", seats: "Số chỗ" },
      { fullName: reg.fullName, zaloName: reg.zaloName, phone: reg.phone, plate: reg.plate, birthYear: reg.birthYear ?? "", address: reg.address ?? "", vehicleType: reg.vehicleType, vehicleColor: reg.vehicleColor, seats: reg.seats, driverCode: "", memberType: "" },
      f,
    );
    setConfirm({
      title: `Phê duyệt và tạo tài xế ${f.driverCode}?`,
      description: `Sẽ tạo hồ sơ chính thức, loại thành viên "${f.memberType}". ${edited.length ? "Bạn đã chỉnh sửa các trường dưới đây so với thông tin tài xế gửi:" : ""}`,
      changes: edited,
      confirmLabel: "Xác nhận phê duyệt",
      onConfirm: async () => {
        await run(
          () => approve({ registrationId: reg._id, driverCode: f.driverCode, memberType: f.memberType, fullName: f.fullName, zaloName: f.zaloName, phone: f.phone, plate: f.plate, birthYear: f.birthYear, address: f.address, vehicleType: f.vehicleType, vehicleColor: f.vehicleColor, seats: f.seats }),
          `Đã duyệt và cấp mã ${f.driverCode}`,
        );
        setConfirm(null);
      },
    });
  };

  const input = (label: string, k: keyof Form, isNewField = false) => (
    <div className="space-y-1.5">
      <Label>{label}<NewBadge show={isNewField} /></Label>
      <Input value={f[k]} onChange={set(k)} disabled={!pending} />
    </div>
  );

  if (mode === "reject") {
    return (
      <>
        <div className="space-y-2">
          <Label>Lý do từ chối</Label>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ví dụ: Thông tin không đầy đủ" />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setMode("view")}>Quay lại</Button>
          <Button variant="destructive" disabled={busy} onClick={() => run(() => reject({ registrationId: reg._id, reason }), "Đã từ chối đăng ký")}>
            Xác nhận từ chối
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar className="size-16">
          {reg.avatarUrl && <AvatarImage src={reg.avatarUrl} className="object-cover" />}
          <AvatarFallback>{reg.fullName.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-semibold">{reg.fullName}</p>
          <p className="text-xs text-muted-foreground">Gửi lúc {fmtDateTime(reg.createdAt)}</p>
        </div>
      </div>
      {pending && reg.warnings.length > 0 && (
        <div className="space-y-1 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          {reg.warnings.map((w) => (
            <p key={w} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" /> {w}</p>
          ))}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {input("Họ và tên", "fullName")}
        {input("Tên Zalo", "zaloName")}
        {input("Năm sinh", "birthYear")}
        <div className="sm:col-span-2">{input("Địa chỉ", "address")}</div>
        {input("Số điện thoại", "phone")}
        {input("Biển số", "plate")}
        {input("Loại xe", "vehicleType", pending && reg.newFields.vehicleType && isNew(config.vehicleTypes, f.vehicleType))}
        {input("Màu xe", "vehicleColor", pending && reg.newFields.vehicleColor && isNew(config.vehicleColors, f.vehicleColor))}
        {input("Số chỗ", "seats", pending && reg.newFields.seats && isNew(config.seatOptions, f.seats))}
      </div>
      {pending && (
        <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
          <CodeField label="Mã tài xế *" value={f.driverCode} onChange={(v) => setF((p) => ({ ...p, driverCode: v }))} state={codeCheck.state} onRetry={codeCheck.recheck} />
          <div className="space-y-1.5">
            <Label>Loại thành viên</Label>
            <select
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              value={f.memberType}
              onChange={(e) => setF((p) => ({ ...p, memberType: e.target.value }))}
            >
              {config.memberTypes.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            Giá trị phương tiện mới sẽ được thêm vào danh mục Cấu hình khi bạn phê duyệt.
          </p>
        </div>
      )}
      {!pending && (
        <p className="text-sm text-muted-foreground">
          {reg.status === "approved" ? "Đã duyệt" : "Đã từ chối"} bởi {reg.processedByName} lúc {reg.processedAt ? fmtDateTime(reg.processedAt) : ""}
          {reg.rejectReason ? ` · Lý do: ${reg.rejectReason}` : ""}
        </p>
      )}
      {pending && (
        <DialogFooter>
          <Button variant="destructive" disabled={busy} onClick={() => setMode("reject")}>TỪ CHỐI</Button>
          <Button
            disabled={busy || codeBad || !f.driverCode.trim()}
            onClick={askApprove}
          >
            PHÊ DUYỆT
          </Button>
        </DialogFooter>
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}

export default function RegistrationDialog({ id, onClose }: { id: Id<"driver_registrations"> | null; onClose: () => void }) {
  const reg = useDetail(id);
  // Admin xác định đây là người khác dù có trùng một vài thông tin
  const [asNew, setAsNew] = useState<string | null>(null);
  const compare = !!reg && !!reg.current && asNew !== reg._id && (reg.status === "pending" || (!!reg.requestType && reg.requestType !== "new"));
  return (
    <Dialog open={!!id} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>{compare ? "Đối chiếu với hồ sơ đã có" : "Chi tiết đăng ký"}</DialogTitle></DialogHeader>
        {reg === undefined && <Skeleton className="h-48 w-full" />}
        {reg === null && <p className="text-sm text-muted-foreground">Không tìm thấy yêu cầu.</p>}
        {reg && compare ? (
          <ChangeRequest key={reg._id} reg={reg} onClose={onClose} onNotSame={() => setAsNew(reg._id)} />
        ) : (
          reg && <Body key={reg._id} reg={reg} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}
