import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import ConfirmDialog, { diffFields, type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import CodeField from "@/components/code-field.tsx";
import { useCodeCheck } from "@/hooks/use-code-check.ts";
import { useStore } from "@/lib/store.tsx";
import { todayStr } from "@/lib/scores.ts";
import type { Driver } from "@/lib/types.ts";

const NEW_VALUE = "__new__";

const FIELD_LABELS: Partial<Record<keyof Driver, string>> = {
  code: "Mã tài xế", joinDate: "Ngày tham gia", zaloName: "Tên Zalo", fullName: "Họ tên", birthYear: "Năm sinh",
  phone: "Số điện thoại", vehicleType: "Loại xe", vehicleColor: "Màu xe", seats: "Số chỗ", plate: "Biển số xe",
  address: "Địa chỉ", memberType: "Loại thành viên", status: "Trạng thái hoạt động", note: "Ghi chú", avatarStorageId: "Ảnh đại diện",
};

function SelectField({
  label,
  value,
  onChange,
  options,
  addLabel,
  addPlaceholder,
  numeric,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  addLabel?: string;
  addPlaceholder?: string;
  numeric?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  // Giá trị hiện có của tài xế nhưng chưa nằm trong danh mục vẫn phải hiển thị
  const known = options.some((o) => o.trim().toLowerCase() === value.trim().toLowerCase());
  const items = value && !known && !adding ? [...options, value] : options;
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select
        value={adding ? NEW_VALUE : value || undefined}
        onValueChange={(v) => {
          if (v === NEW_VALUE) {
            setAdding(true);
            onChange("");
          } else {
            setAdding(false);
            onChange(v);
          }
        }}
      >
        <SelectTrigger>
          <SelectValue placeholder="Chọn..." />
        </SelectTrigger>
        <SelectContent>
          {items.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
          {addLabel && (
            <>
              <SelectSeparator />
              <SelectItem value={NEW_VALUE}>{addLabel}</SelectItem>
            </>
          )}
        </SelectContent>
      </Select>
      {adding && (
        <Input
          autoFocus
          type={numeric ? "number" : "text"}
          min={numeric ? 1 : undefined}
          step={numeric ? 1 : undefined}
          placeholder={addPlaceholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

export default function DriverDialog({
  open,
  onOpenChange,
  driver,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  driver: Driver | null;
}) {
  const { config, saveDriver, nextCode, uploadAvatar } = useStore();
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [f, setF] = useState<Omit<Driver, "id"> & { id?: string }>(
    driver ?? {
      code: nextCode(),
      joinDate: todayStr(),
      zaloName: "",
      fullName: "",
      birthYear: "",
      phone: "",
      vehicleType: "",
      vehicleColor: "",
      seats: "",
      plate: "",
      address: "",
      memberType: config.memberTypes[0] ?? "",
      status: config.activeStatus,
      note: "",
    },
  );
  // Sửa tài xế mà giữ nguyên mã thì không cần kiểm tra
  const codeUnchanged = !!driver && driver.code.trim().toLowerCase() === f.code.trim().toLowerCase();
  const codeCheck = useCodeCheck(f.code, driver?.id, codeUnchanged);
  const codeBlocked = !codeUnchanged && codeCheck.state !== "ok" && f.code.trim() !== "";
  const set = (k: keyof Driver) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const text = (label: string, k: keyof Driver, type = "text", placeholder?: string) => (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input type={type} placeholder={placeholder} value={String(f[k] ?? "")} onChange={(e) => set(k)(e.target.value)} />
    </div>
  );

  // Tải ảnh lên kho lưu trữ ngay khi chọn; chỉ xem trước tạm, database lưu tham chiếu khi bấm Lưu
  const onAvatar = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    const storageId = await uploadAvatar(file);
    setUploading(false);
    if (storageId) setF((p) => ({ ...p, avatarStorageId: storageId, avatar: URL.createObjectURL(file) }));
  };

  const submit = async () => {
    if (!f.zaloName.trim() || !f.code.trim()) {
      toast.error("Vui lòng nhập mã tài xế và tên Zalo");
      return;
    }
    if (f.seats.trim() && !/^[1-9][0-9]*$/.test(f.seats.trim())) {
      toast.error("Số chỗ phải là số nguyên dương (ví dụ 4, 7, 16)");
      return;
    }
    if (codeBlocked) {
      toast.error(codeCheck.state === "taken" ? "Mã tài xế này đã tồn tại. Vui lòng nhập mã khác." : "Chưa xác minh được mã tài xế, vui lòng đợi hoặc thử lại");
      return;
    }
    if (uploading) {
      toast.error("Ảnh đang được tải lên, vui lòng đợi");
      return;
    }
    if (!driver) return save();
    const changes = diffFields(FIELD_LABELS, driver, f, (k, v) => (k === "avatarStorageId" ? (v ? "Có ảnh" : "") : String(v ?? "")));
    if (changes.length === 0) {
      toast.info("Không có thay đổi nào để lưu");
      onOpenChange(false);
      return;
    }
    setConfirm({
      title: "Bạn có chắc chắn muốn lưu các thay đổi này không?",
      description: `Tài xế ${driver.code} - ${driver.zaloName}`,
      changes,
      cancelLabel: "Quay lại chỉnh sửa",
      confirmLabel: "Xác nhận lưu",
      onConfirm: save,
    });
  };

  const save = async () => {
    if (!(await saveDriver(f))) {
      codeCheck.recheck(); // nếu lỗi do trùng mã lúc lưu, báo ngay dưới ô mã
      return;
    }
    toast.success(driver ? "Đã cập nhật tài xế" : "Đã thêm tài xế");
    setConfirm(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{driver ? "Sửa tài xế" : "Thêm tài xế"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Ảnh</Label>
            <div className="flex items-center gap-3">
              {f.avatar && <img src={f.avatar} alt="Ảnh" className="size-12 rounded-full object-cover" />}
              <Input type="file" accept="image/*" onChange={(e) => onAvatar(e.target.files?.[0])} />
            </div>
          </div>
          <CodeField value={f.code} onChange={set("code")} state={codeUnchanged ? "idle" : codeCheck.state} onRetry={codeCheck.recheck} />
          {text("Ngày tham gia", "joinDate", "date")}
          {text("Tên Zalo", "zaloName", "text", "Hùng Sedan")}
          {text("Họ tên", "fullName", "text", "Nguyễn Văn A")}
          {text("Năm sinh", "birthYear", "number", "1990")}
          {text("Số điện thoại", "phone", "tel", "0901234567")}
          <SelectField label="Loại xe" value={f.vehicleType} onChange={set("vehicleType")} options={config.vehicleTypes} addLabel="+ Thêm loại xe mới..." addPlaceholder="Nhập loại xe mới" />
          <SelectField label="Màu xe" value={f.vehicleColor} onChange={set("vehicleColor")} options={config.vehicleColors} addLabel="+ Thêm màu mới..." addPlaceholder="Nhập màu xe mới" />
          <SelectField label="Số chỗ" value={f.seats} onChange={set("seats")} options={config.seatOptions} addLabel="+ Thêm số chỗ mới..." addPlaceholder="Nhập số chỗ mới" numeric />
          {text("Biển số xe", "plate", "text", "51A-123.45")}
          <div className="sm:col-span-2">{text("Địa chỉ", "address")}</div>
          <SelectField label="Loại thành viên" value={f.memberType} onChange={set("memberType")} options={config.memberTypes} />
          <SelectField label="Trạng thái hoạt động" value={f.status} onChange={set("status")} options={config.statuses} />
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Ghi chú</Label>
            <Textarea value={f.note} onChange={(e) => set("note")(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={submit} disabled={codeBlocked}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </Dialog>
  );
}
