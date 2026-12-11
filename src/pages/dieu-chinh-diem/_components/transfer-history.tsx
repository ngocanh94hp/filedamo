import { useState } from "react";
import { toast } from "sonner";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import Pager, { usePaged } from "@/components/pager.tsx";
import { useStore } from "@/lib/store.tsx";
import { fmtDate, fmtDateTime, fmtPoints } from "@/lib/scores.ts";
import type { Transfer } from "@/lib/types.ts";

export default function TransferHistory() {
  const { drivers, transfers, cancelTransfer } = useStore();
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [target, setTarget] = useState<Transfer | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const who = (id: string) => {
    const d = drivers.find((x) => x.id === id);
    return d ? `${d.code} - ${d.zaloName}` : "?";
  };
  const term = q.trim().toLowerCase();
  const rows = transfers.filter((t) => {
    if (from && t.date < from) return false;
    if (to && t.date > to) return false;
    if (!term) return true;
    const a = drivers.find((d) => d.id === t.fromId);
    const b = drivers.find((d) => d.id === t.toId);
    return [t.code, a?.code, a?.zaloName, a?.fullName, b?.code, b?.zaloName, b?.fullName].some((s) => s?.toLowerCase().includes(term));
  });
  const paged = usePaged(rows, 10);

  const doCancel = async () => {
    if (!target || busy) return;
    if (!reason.trim()) return toast.error("Vui lòng nhập lý do hủy");
    setBusy(true);
    const ok = await cancelTransfer(target.id, reason.trim());
    setBusy(false);
    if (!ok) return;
    toast.success("Đã hủy san điểm, điểm của hai bên đã được hoàn lại");
    setTarget(null);
    setReason("");
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Mã giao dịch, mã hoặc tên tài xế..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Input type="date" className="w-auto" aria-label="Từ ngày" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input type="date" className="w-auto" aria-label="Đến ngày" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Mã GD</TableHead>
              <TableHead>Ngày / giờ tạo</TableHead>
              <TableHead>Người san</TableHead>
              <TableHead>Người nhận</TableHead>
              <TableHead>Điểm</TableHead>
              <TableHead>Nội dung</TableHead>
              <TableHead>Người thực hiện</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.rows.length === 0 && (
              <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">Chưa có giao dịch san điểm</TableCell></TableRow>
            )}
            {paged.rows.map((t) => (
              <TableRow key={t.id} className={t.cancelled ? "text-muted-foreground" : undefined}>
                <TableCell className="whitespace-nowrap font-medium">{t.code}</TableCell>
                <TableCell className="whitespace-nowrap">{fmtDate(t.date)}<br /><span className="text-xs text-muted-foreground">{fmtDateTime(t.createdAt)}</span></TableCell>
                <TableCell className="whitespace-nowrap">{who(t.fromId)}</TableCell>
                <TableCell className="whitespace-nowrap">{who(t.toId)}</TableCell>
                <TableCell><Badge variant="secondary">{fmtPoints(t.points)}</Badge></TableCell>
                <TableCell className="max-w-48 truncate" title={t.content}>{t.content}</TableCell>
                <TableCell className="whitespace-nowrap">{t.createdByName}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {t.cancelled ? (
                    <div>
                      <Badge variant="destructive">Đã hủy</Badge>
                      <p className="max-w-40 truncate text-xs" title={t.cancelReason}>{t.cancelReason} · {t.cancelledByName}</p>
                    </div>
                  ) : (
                    <Badge>Hiệu lực</Badge>
                  )}
                </TableCell>
                <TableCell>
                  {!t.cancelled && <Button size="sm" variant="ghost" onClick={() => setTarget(t)}>Hủy</Button>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pager {...paged} />
      <Dialog open={!!target} onOpenChange={(o) => !o && !busy && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hủy giao dịch san điểm {target?.code}?</DialogTitle>
            <DialogDescription>
              {target && `${who(target.fromId)} được hoàn lại ${fmtPoints(target.points)} điểm; ${who(target.toId)} bị trừ lại ${fmtPoints(target.points)} điểm. Giao dịch được giữ lại với trạng thái Đã hủy.`}
            </DialogDescription>
          </DialogHeader>
          <Textarea placeholder="Lý do hủy (bắt buộc)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <DialogFooter>
            <Button variant="ghost" disabled={busy} onClick={() => setTarget(null)}>Quay lại</Button>
            <Button variant="destructive" disabled={busy} onClick={doCancel}>Xác nhận hủy</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
