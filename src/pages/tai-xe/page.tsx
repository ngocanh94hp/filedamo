import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Download, Pencil, Plus, Power, PowerOff, Search, Trash2, Upload, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Card } from "@/components/ui/card.tsx";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import PageHeader from "@/components/page-header.tsx";
import Pager, { usePaged } from "@/components/pager.tsx";
import { useStore } from "@/lib/store.tsx";
import { exportExcel } from "@/lib/excel.ts";
import { fmtDate } from "@/lib/scores.ts";
import type { Driver } from "@/lib/types.ts";
import ImportDialog from "./_components/import-dialog.tsx";
import BulkDialog, { type BulkAction } from "./_components/bulk-dialog.tsx";
import DriverDialog from "./_components/driver-dialog.tsx";

const COLS: [string, keyof Driver][] = [
  ["Mã tài xế", "code"],
  ["Ngày tham gia", "joinDate"],
  ["Tên Zalo", "zaloName"],
  ["Họ tên", "fullName"],
  ["Năm sinh", "birthYear"],
  ["Số điện thoại", "phone"],
  ["Loại xe", "vehicleType"],
  ["Màu xe", "vehicleColor"],
  ["Số chỗ", "seats"],
  ["Biển số xe", "plate"],
  ["Địa chỉ", "address"],
  ["Loại thành viên", "memberType"],
  ["Trạng thái", "status"],
  ["Ghi chú", "note"],
];

function FilterSel({
  value,
  set,
  label,
  options,
}: {
  value: string;
  set: (v: string) => void;
  label: string;
  options: string[];
}) {
  return (
    <Select value={value} onValueChange={set}>
      <SelectTrigger className="w-full sm:w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{label}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o} value={o}>
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function DriversPage() {
  const { drivers, config } = useStore();
  // Bộ lọc nằm trên URL để quay lại từ trang chi tiết vẫn giữ nguyên
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const param = (k: string, d: string) => sp.get(k) ?? d;
  const setParam = (k: string, v: string, d: string) =>
    setSp(
      (prev) => {
        const n = new URLSearchParams(prev);
        if (v === d) n.delete(k);
        else n.set(k, v);
        return n;
      },
      { replace: true },
    );
  const q = param("q", "");
  const status = param("status", "all");
  const member = param("member", "all");
  const vehicle = param("vehicle", "all");
  const setQ = (v: string) => setParam("q", v, "");
  const setStatus = (v: string) => setParam("status", v, "all");
  const setMember = (v: string) => setParam("member", v, "all");
  const setVehicle = (v: string) => setParam("vehicle", v, "all");
  const [editing, setEditing] = useState<Driver | null>(null);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState<BulkAction | null>(null);

  const term = q.trim().toLowerCase();
  const filtered = drivers.filter(
    (d) =>
      (status === "all" || d.status === status) &&
      (member === "all" || d.memberType === member) &&
      (vehicle === "all" || d.vehicleType === vehicle) &&
      (!term ||
        [d.code, d.fullName, d.zaloName, d.plate, d.phone].some((s) => s.toLowerCase().includes(term))),
  );
  const paged = usePaged(filtered, 10);
  const selected = drivers.filter((d) => picked.has(d.id));
  // "Chọn tất cả" chỉ áp dụng cho các dòng đang hiển thị ở trang hiện tại
  const pageIds = paged.rows.map((d) => d.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => picked.has(id));
  const toggle = (id: string, on: boolean) =>
    setPicked((prev) => {
      const n = new Set(prev);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const togglePage = (on: boolean) =>
    setPicked((prev) => {
      const n = new Set(prev);
      for (const id of pageIds) {
        if (on) n.add(id);
        else n.delete(id);
      }
      return n;
    });

  const doExport = () =>
    exportExcel(
      "danh-sach-tai-xe",
      filtered.map((d) => Object.fromEntries(COLS.map(([label, key]) => [label, String(d[key] ?? "")]))),
    );

  return (
    <>
      <PageHeader
        title="Quản lý tài xế"
        description="Danh sách thành viên nhóm xe ghép"
        actions={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload className="size-4" /> Import Excel
            </Button>
            <Button variant="secondary" onClick={doExport}>
              <Download className="size-4" /> Xuất Excel
            </Button>
            <Button
              onClick={() => {
                setEditing(null);
                setOpen(true);
              }}
            >
              <Plus className="size-4" /> Thêm tài xế
            </Button>
          </>
        }
      />
      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-2 border-b p-4 sm:flex-row sm:flex-wrap">
          <div className="relative flex-1 sm:min-w-64">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Tìm theo mã, tên, Zalo, biển số, SĐT..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                paged.setPage(0);
              }}
            />
          </div>
          <FilterSel value={status} set={setStatus} label="Mọi trạng thái" options={config.statuses} />
          <FilterSel value={member} set={setMember} label="Mọi loại TV" options={config.memberTypes} />
          <FilterSel value={vehicle} set={setVehicle} label="Mọi loại xe" options={config.vehicleTypes} />
        </div>
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-primary/5 px-4 py-2">
            <span className="text-sm font-medium">Đã chọn {selected.length} tài xế</span>
            <Button size="sm" variant="secondary" onClick={() => setBulk("activate")}><Power className="size-4" /> Bật hoạt động</Button>
            <Button size="sm" variant="secondary" onClick={() => setBulk("deactivate")}><PowerOff className="size-4" /> Ngừng hoạt động</Button>
            <Button size="sm" variant="destructive" onClick={() => setBulk("delete")}><Trash2 className="size-4" /> Xóa đã chọn</Button>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setPicked(new Set())}><X className="size-4" /> Bỏ chọn tất cả</Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox checked={allOnPage} onCheckedChange={(c) => togglePage(c === true)} aria-label="Chọn tất cả trang này" />
                </TableHead>
                <TableHead>Tài xế</TableHead>
                <TableHead>Họ tên</TableHead>
                <TableHead>SĐT</TableHead>
                <TableHead>Xe</TableHead>
                <TableHead>Biển số</TableHead>
                <TableHead>Thành viên</TableHead>
                <TableHead>Tham gia</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.rows.map((d) => (
                <TableRow
                  key={d.id}
                  className="cursor-pointer hover:bg-accent/60"
                  onClick={() => navigate(`/tai-xe/${d.id}`, { state: { search: sp.toString() } })}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox checked={picked.has(d.id)} onCheckedChange={(c) => toggle(d.id, c === true)} aria-label={`Chọn ${d.code}`} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-9">
                        {d.avatar && <AvatarImage src={d.avatar} className="object-cover" />}
                        <AvatarFallback>{d.zaloName.slice(0, 1)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-semibold">{d.code}</p>
                        <p className="text-xs text-muted-foreground">{d.zaloName}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{d.fullName}</TableCell>
                  <TableCell>{d.phone}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {d.vehicleType} {d.seats}c · {d.vehicleColor}
                  </TableCell>
                  <TableCell>{d.plate}</TableCell>
                  <TableCell>{d.memberType}</TableCell>
                  <TableCell>{fmtDate(d.joinDate)}</TableCell>
                  <TableCell>
                    <Badge variant={d.status === config.activeStatus ? "default" : "secondary"}>
                      {d.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Chỉnh sửa"
                      onClick={(e) => {
                        e.stopPropagation(); // không mở trang chi tiết
                        setEditing(d);
                        setOpen(true);
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {paged.rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                    Không có tài xế phù hợp
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <Pager {...paged} />
      </Card>
      <DriverDialog key={editing?.id ?? `new-${open}`} open={open} onOpenChange={setOpen} driver={editing} />
      <BulkDialog action={bulk} selected={selected} onClose={() => setBulk(null)} onDone={() => setPicked(new Set())} />
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </>
  );
}
