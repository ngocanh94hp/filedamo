import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Switch } from "@/components/ui/switch.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import PageHeader from "@/components/page-header.tsx";
import AdminAccounts from "./_components/admin-accounts.tsx";
import ConfirmDialog, { diffFields, type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import { useStore } from "@/lib/store.tsx";
import type { Config } from "@/lib/types.ts";

type ListKey = "memberTypes" | "vehicleTypes" | "vehicleColors" | "seatOptions" | "statuses" | "reasons";

const LISTS: { key: ListKey; title: string }[] = [
  { key: "memberTypes", title: "Loại thành viên" },
  { key: "vehicleTypes", title: "Loại xe" },
  { key: "vehicleColors", title: "Màu xe" },
  { key: "seatOptions", title: "Số chỗ" },
  { key: "statuses", title: "Trạng thái tài xế" },
  { key: "reasons", title: "Lý do điều chỉnh điểm" },
];

type ListEditorProps = {
  title: string;
  items: string[];
  onChange: (v: string[]) => void;
  // Chỉ dùng cho Loại thành viên: bật/tắt hiển thị trên bảng điểm công khai
  hidden?: string[];
  onHiddenChange?: (v: string[]) => void;
};

function ListEditor({ title, items, onChange, hidden, onHiddenChange }: ListEditorProps) {
  const [v, setV] = useState("");
  const add = () => {
    const t = v.trim();
    if (!t || items.includes(t)) return;
    onChange([...items, t]);
    setV("");
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {items.map((i) => (
            <Badge key={i} variant="secondary" className="gap-1 py-1">
              {i}
              <button className="cursor-pointer" onClick={() => {
                  onChange(items.filter((x) => x !== i));
                  onHiddenChange?.((hidden ?? []).filter((h) => h !== i));
                }}>
                <X className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
        {onHiddenChange && (
          <div className="space-y-2 rounded-lg border p-3">
            <p className="text-xs font-medium text-muted-foreground">Hiển thị trên bảng điểm công khai</p>
            {items.map((i) => {
              const shown = !(hidden ?? []).some((h) => h.trim().toLowerCase() === i.trim().toLowerCase());
              return (
                <div key={i} className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm">{i}</span>
                  <Switch
                    checked={shown}
                    onCheckedChange={(on) =>
                      onHiddenChange(
                        on ? (hidden ?? []).filter((h) => h.trim().toLowerCase() !== i.trim().toLowerCase()) : [...(hidden ?? []), i],
                      )
                    }
                  />
                </div>
              );
            })}
          </div>
        )}
        <div className="flex gap-2">
          <Input placeholder="Thêm mới..." value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <Button variant="secondary" onClick={add}>
            Thêm
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ConfigPage() {
  const { config, setConfig } = useStore();
  const [c, setC] = useState<Config>(config);
  const [quick, setQuick] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const onLogo = (file?: File) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => setC((p) => ({ ...p, logo: String(r.result) }));
    r.readAsDataURL(file);
  };
  const addQuick = () => {
    const n = parseFloat(quick);
    if (!(n > 0) || c.quickPoints.includes(n)) return;
    setC({ ...c, quickPoints: [...c.quickPoints, n].sort((a, b) => a - b) });
    setQuick("");
  };
  const askSave = () => {
    const changes = diffFields<Config>(
      {
        groupName: "Tên nhóm", logo: "Logo", refValue: "Giá trị tham chiếu 1 điểm", buyValue: "Giá mua/nạp 1 điểm",
        quickPoints: "Các mức điểm nhanh", memberTypes: "Loại thành viên", vehicleTypes: "Loại xe", vehicleColors: "Màu xe",
        seatOptions: "Số chỗ", statuses: "Trạng thái tài xế", reasons: "Lý do điều chỉnh điểm", hiddenMemberTypes: "Loại thành viên ẩn khỏi bảng điểm công khai",
      },
      config,
      c,
      (k, v) => (k === "logo" ? (v ? "Có logo" : "") : Array.isArray(v) ? v.join(", ") : String(v ?? "")),
    );
    if (changes.length === 0) {
      toast.info("Không có thay đổi nào để lưu");
      return;
    }
    setConfirm({
      title: "Bạn có chắc chắn muốn lưu các thay đổi này không?",
      description: "Danh mục đang dùng cho tài xế cũ không bị xóa dữ liệu, nhưng sẽ không còn xuất hiện trong danh sách chọn.",
      changes,
      cancelLabel: "Quay lại chỉnh sửa",
      confirmLabel: "Xác nhận lưu",
      onConfirm: async () => {
        if (await setConfig(c)) {
          toast.success("Đã lưu cấu hình");
          setConfirm(null);
        }
      },
    });
  };

  return (
    <>
      <PageHeader title="Cấu hình" actions={<Button onClick={askSave}>Lưu cấu hình</Button>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Thông tin chung</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Tên nhóm</Label>
              <Input value={c.groupName} onChange={(e) => setC({ ...c, groupName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Logo</Label>
              <div className="flex items-center gap-3">
                {c.logo && <img src={c.logo} alt="Logo" className="size-10 rounded-lg object-cover" />}
                <Input type="file" accept="image/*" onChange={(e) => onLogo(e.target.files?.[0])} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Giá trị tham chiếu 1 điểm (đ)</Label>
              <Input type="number" value={c.refValue} onChange={(e) => setC({ ...c, refValue: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>Giá mua/nạp 1 điểm (đ)</Label>
              <Input type="number" value={c.buyValue} onChange={(e) => setC({ ...c, buyValue: Number(e.target.value) })} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Các mức điểm nhanh</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {c.quickPoints.map((p) => (
                <Badge key={p} variant="secondary" className="gap-1 py-1">
                  {p}
                  <button className="cursor-pointer" onClick={() => setC({ ...c, quickPoints: c.quickPoints.filter((x) => x !== p) })}>
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
            <div className="flex gap-2">
              <Input type="number" step="0.25" placeholder="VD: 2.5" value={quick} onChange={(e) => setQuick(e.target.value)} />
              <Button variant="secondary" onClick={addQuick}>
                Thêm
              </Button>
            </div>
          </CardContent>
        </Card>
        {LISTS.map(({ key, title }) => (
          <ListEditor
            key={key}
            title={title}
            items={c[key]}
            onChange={(v) => setC({ ...c, [key]: v })}
            {...(key === "memberTypes"
              ? { hidden: c.hiddenMemberTypes, onHiddenChange: (v: string[]) => setC({ ...c, hiddenMemberTypes: v }) }
              : {})}
          />
        ))}
        <div className="lg:col-span-2">
          <AdminAccounts />
        </div>
      </div>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
