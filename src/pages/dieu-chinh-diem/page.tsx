import { useState } from "react";
import { toast } from "sonner";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import PageHeader from "@/components/page-header.tsx";
import DriverPicker from "@/components/driver-picker.tsx";
import Pager, { usePaged } from "@/components/pager.tsx";
import ConfirmDialog, { type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import TransferForm from "./_components/transfer-form.tsx";
import TransferHistory from "./_components/transfer-history.tsx";
import { useStore } from "@/lib/store.tsx";
import { fmtDate, fmtMoney, fmtPoints, todayStr } from "@/lib/scores.ts";

export default function AdjustmentsPage() {
  const { config, drivers, adjustments, addAdjustment } = useStore();
  const [driverId, setDriverId] = useState("");
  const [direction, setDirection] = useState<"add" | "sub">("add");
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  // Dòng sinh từ san điểm xem ở tab "Lịch sử san điểm"; tab này chỉ có điều chỉnh thông thường
  const paged = usePaged(adjustments.filter((a) => !a.transferId), 10);
  const [tab, setTab] = useState("normal");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const pts = parseFloat(points);
  const submit = async () => {
    if (!driverId) return toast.error("Vui lòng chọn tài xế");
    if (!(pts > 0)) return toast.error("Số điểm phải lớn hơn 0");
    if (!reason) return toast.error("Vui lòng chọn lý do");
    const d = drivers.find((x) => x.id === driverId);
    setConfirm({
      title: "Xác nhận điều chỉnh điểm?",
      description: "Điều chỉnh được ghi vĩnh viễn và không thể sửa hay xóa; muốn đảo lại phải tạo điều chỉnh ngược.",
      changes: [
        { label: `Tài xế ${d?.code} - ${d?.zaloName}`, from: "Điểm hiện tại", to: `${direction === "add" ? "Cộng" : "Trừ"} ${fmtPoints(pts)} điểm` },
        { label: "Lý do", from: "", to: note ? `${reason} (${note})` : reason },
      ],
      confirmLabel: "Xác nhận điều chỉnh",
      destructive: direction === "sub",
      onConfirm: async () => {
        if (!(await addAdjustment({ date: todayStr(), driverId, direction, points: pts, reason, note }))) return;
        toast.success("Đã điều chỉnh điểm");
        setPoints("");
        setNote("");
        setConfirm(null);
      },
    });
  };

  return (
    <>
      <PageHeader title="Điều chỉnh điểm" description="Số dư không được sửa trực tiếp, chỉ thay đổi qua điều chỉnh có lý do" />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>{tab === "transfer" ? "San điểm giữa tài xế" : "Tạo điều chỉnh"}</CardTitle>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="w-full">
                <TabsTrigger value="normal" className="flex-1">Điều chỉnh thường</TabsTrigger>
                <TabsTrigger value="transfer" className="flex-1">San điểm</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          {tab === "transfer" ? (
            <CardContent><TransferForm /></CardContent>
          ) : (
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tài xế</Label>
              <DriverPicker value={driverId} onChange={setDriverId} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant={direction === "add" ? "default" : "secondary"} onClick={() => setDirection("add")}>
                <Plus className="size-4" /> Cộng điểm
              </Button>
              <Button variant={direction === "sub" ? "destructive" : "secondary"} onClick={() => setDirection("sub")}>
                <Minus className="size-4" /> Trừ điểm
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label>Số điểm</Label>
              <Input type="number" step="0.25" min="0" value={points} onChange={(e) => setPoints(e.target.value)} />
              {pts > 0 && (
                <p className="text-xs text-muted-foreground">≈ {fmtMoney(pts * config.buyValue)} theo giá nạp</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Lý do</Label>
              <Select value={reason || undefined} onValueChange={setReason}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn lý do" />
                </SelectTrigger>
                <SelectContent>
                  {config.reasons.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Ghi chú</Label>
              <Textarea placeholder="VD: Nạp 425.000đ" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <Button className="w-full" onClick={submit}>
              Lưu điều chỉnh
            </Button>
          </CardContent>
          )}
        </Card>
        <Card className="gap-0 py-0">
          <CardHeader className="border-b py-4">
            <CardTitle>{tab === "transfer" ? "Lịch sử san điểm" : "Lịch sử điều chỉnh"}</CardTitle>
          </CardHeader>
          {tab === "transfer" ? <TransferHistory /> : (<>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ngày</TableHead>
                  <TableHead>Tài xế</TableHead>
                  <TableHead>Điểm</TableHead>
                  <TableHead>Lý do</TableHead>
                  <TableHead>Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.rows.map((a) => {
                  const d = drivers.find((x) => x.id === a.driverId);
                  return (
                    <TableRow key={a.id}>
                      <TableCell>{fmtDate(a.date)}</TableCell>
                      <TableCell className="whitespace-nowrap">{d?.code} - {d?.zaloName}</TableCell>
                      <TableCell>
                        <Badge variant={a.direction === "add" ? "default" : "destructive"}>
                          {a.direction === "add" ? "+" : "-"}{fmtPoints(a.points)}
                        </Badge>
                      </TableCell>
                      <TableCell>{a.reason}</TableCell>
                      <TableCell className="max-w-48 truncate">{a.note}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <Pager {...paged} />
          </>)}
        </Card>
      </div>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
