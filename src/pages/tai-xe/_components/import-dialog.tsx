import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { useStore } from "@/lib/store.tsx";
import { downloadTemplate, parseDriverFile, type ImportRow } from "@/lib/driver-excel.ts";
import { todayStr } from "@/lib/scores.ts";

export default function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { config, drivers, importDrivers } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  const close = (o: boolean) => {
    if (!o) setRows(null);
    onOpenChange(o);
  };

  const onFile = async (file: File) => {
    setBusy(true);
    try {
      const existing = new Set(drivers.map((d) => d.code.trim().toLowerCase()));
      setRows(await parseDriverFile(file, config, existing, todayStr()));
    } catch {
      toast.error("Không đọc được file. Hãy dùng file Excel mẫu (.xlsx)");
    } finally {
      setBusy(false);
    }
  };

  const valid = rows?.filter((r) => r.errors.length === 0) ?? [];
  const invalid = rows?.filter((r) => r.errors.length > 0) ?? [];
  const dupCount = invalid.filter((r) => r.errors.some((e) => e.includes("Trùng mã") || e.includes("đã tồn tại"))).length;

  const confirm = async () => {
    setBusy(true);
    const ok = await importDrivers(valid.map((r) => r.data));
    setBusy(false);
    if (ok) {
      toast.success(`Đã import ${valid.length} tài xế`);
      close(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import tài xế từ Excel</DialogTitle>
          <DialogDescription>Dữ liệu chỉ được ghi sau khi bạn xem trước và xác nhận.</DialogDescription>
        </DialogHeader>

        {!rows && (
          <div className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Tải file Excel mẫu (có sheet "Hướng dẫn" kèm ví dụ).</li>
              <li>Điền tài xế vào sheet "Danh sách tài xế", từ dòng 2.</li>
              <li>Tải file lên để xem trước và kiểm tra lỗi.</li>
            </ol>
            <p className="text-xs text-muted-foreground">Ảnh tài xế không import qua Excel; thêm riêng trong hồ sơ tài xế.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" onClick={() => void downloadTemplate(config)}>
                <Download className="size-4" /> Tải file Excel mẫu
              </Button>
              <Button onClick={() => fileRef.current?.click()} disabled={busy}>
                {busy ? <Spinner /> : <Upload className="size-4" />} Chọn file để import
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onFile(f);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        )}

        {rows && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              {[
                ["Tổng số dòng", rows.length],
                ["Hợp lệ", valid.length],
                ["Có lỗi", invalid.length],
                ["Trùng mã", dupCount],
              ].map(([label, n]) => (
                <div key={label} className="rounded-lg bg-muted p-2">
                  <p className="text-xl font-bold">{n}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>
            {rows.length === 0 && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <FileSpreadsheet className="size-4" /> File không có dòng dữ liệu nào.
              </p>
            )}
            <div className="max-h-72 overflow-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Dòng</TableHead>
                    <TableHead>Mã</TableHead>
                    <TableHead>Tên Zalo</TableHead>
                    <TableHead>Xe</TableHead>
                    <TableHead>Kết quả</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.line} className={r.errors.length ? "bg-destructive/10" : undefined}>
                      <TableCell>{r.line}</TableCell>
                      <TableCell>{r.data.code}</TableCell>
                      <TableCell>{r.data.zaloName}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {r.data.vehicleType} {r.data.seats && `${r.data.seats}c`} {r.data.vehicleColor}
                      </TableCell>
                      <TableCell>
                        {r.errors.length ? (
                          <span className="text-xs text-destructive">{r.errors.join("; ")}</span>
                        ) : (
                          <Badge>Hợp lệ</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {invalid.length > 0 && valid.length > 0 && (
              <p className="text-xs text-muted-foreground">Các dòng lỗi sẽ được bỏ qua; chỉ import các dòng hợp lệ.</p>
            )}
          </div>
        )}

        {rows && (
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRows(null)} disabled={busy}>
              Chọn file khác
            </Button>
            <Button onClick={confirm} disabled={busy || valid.length === 0}>
              {busy && <Spinner />} Import {valid.length} tài xế
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
