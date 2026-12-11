import { useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import DriverPicker from "@/components/driver-picker.tsx";
import ConfirmDialog, { type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import { useStore } from "@/lib/store.tsx";
import { computeScores, currentYm, fmtPoints, todayStr } from "@/lib/scores.ts";
import type { Driver } from "@/lib/types.ts";

const label = (d?: Driver) => (d ? `${d.code} – ${d.fullName || d.zaloName}` : "?");

function Balance({ name, value, warn }: { name: string; value?: number; warn?: boolean }) {
  if (value === undefined) return null;
  return (
    <p className={warn ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
      Số dư hiện tại của {name}: <b>{fmtPoints(value)}</b> điểm
    </p>
  );
}

export default function TransferForm() {
  const { drivers, passes, adjustments, createTransfer } = useStore();
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [points, setPoints] = useState("");
  const [content, setContent] = useState("");
  const [date, setDate] = useState(todayStr());
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  // Khóa yêu cầu cố định cho mỗi lần xác nhận: bấm lại/gửi lại không tạo giao dịch thứ hai
  const requestKey = useRef(crypto.randomUUID());

  const pts = parseFloat(points);
  const from = drivers.find((d) => d.id === fromId);
  const to = drivers.find((d) => d.id === toId);
  const balances = new Map(computeScores(drivers, passes, adjustments, currentYm()).map((r) => [r.driver.id, r.balance]));
  const fromBal = from ? balances.get(from.id) : undefined;
  const toBal = to ? balances.get(to.id) : undefined;
  // Chỉ cảnh báo, không chặn: hệ thống cho phép số dư âm
  const overBalance = fromBal !== undefined && pts > 0 && pts > fromBal;

  const submit = () => {
    if (!from) return toast.error("Vui lòng chọn tài xế san điểm");
    if (!to) return toast.error("Vui lòng chọn tài xế nhận san điểm");
    if (from.id === to.id) return toast.error("Tài xế san và tài xế nhận phải là hai người khác nhau");
    if (!(pts > 0)) return toast.error("Số điểm san phải lớn hơn 0");
    if (!content.trim()) return toast.error("Vui lòng nhập nội dung san điểm");
    const p = fmtPoints(pts);
    setConfirm({
      title: "XÁC NHẬN SAN ĐIỂM",
      details: (
        <div className="space-y-3 text-sm">
          <div className="space-y-1">
            <p>Tài xế san: <b>{label(from)}</b></p>
            <p>Tài xế nhận: <b>{label(to)}</b></p>
            <p>Số điểm san: <b>{p} điểm</b></p>
          </div>
          <div className="rounded-md border p-3">
            <p className="text-destructive">{from.code}: -{p} điểm</p>
            <p className="text-emerald-600 dark:text-emerald-400">{to.code}: +{p} điểm</p>
          </div>
          {overBalance && (
            <p className="flex items-start gap-1.5 text-destructive">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              Số điểm san lớn hơn số dư hiện có của {from.code} ({fmtPoints(fromBal ?? 0)}). Số dư sẽ âm.
            </p>
          )}
          <p>Bạn có chắc chắn muốn thực hiện?</p>
        </div>
      ),
      cancelLabel: "Hủy",
      confirmLabel: "Xác nhận san điểm",
      onConfirm: async () => {
        const ok = await createTransfer({ requestKey: requestKey.current, date, fromId: from.id, toId: to.id, points: pts, content: content.trim() });
        if (!ok) return;
        toast.success("Đã san điểm");
        requestKey.current = crypto.randomUUID();
        setPoints("");
        setContent("");
        setConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Tài xế san điểm (bị trừ)</Label>
        <DriverPicker value={fromId} onChange={setFromId} excludeId={toId} activeOnly placeholder="Chọn tài xế san..." />
        <Balance name={from?.code ?? ""} value={fromBal} warn={overBalance} />
      </div>
      <div className="space-y-1.5">
        <Label>Tài xế nhận san điểm (được cộng)</Label>
        <DriverPicker value={toId} onChange={setToId} excludeId={fromId} activeOnly placeholder="Chọn tài xế nhận..." />
        <Balance name={to?.code ?? ""} value={toBal} />
      </div>
      <div className="space-y-1.5">
        <Label>Số điểm san</Label>
        <Input type="number" inputMode="decimal" step="0.5" min="0" placeholder="VD: 0.5, 1, 1.5, 2" value={points} onChange={(e) => setPoints(e.target.value)} />
        {overBalance && (
          <p className="text-xs text-destructive">Lớn hơn số dư hiện có của người san. Vẫn được phép, số dư sẽ âm.</p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label>Ngày thực hiện</Label>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value || todayStr())} />
      </div>
      <div className="space-y-1.5">
        <Label>Nội dung / lý do san điểm</Label>
        <Textarea placeholder="VD: A san điểm cho B theo thỏa thuận" value={content} onChange={(e) => setContent(e.target.value)} />
      </div>
      <Button className="w-full" onClick={submit}>Tiếp tục</Button>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
