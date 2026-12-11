import { useMemo, useState } from "react";
import { useDataQuery as useQuery } from "@/lib/data-api";
import { FilterX, Search } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { useSavedFilters } from "@/hooks/use-saved-filters.ts";
import { api } from "@/lib/data-api";
import { Input } from "@/components/ui/input.tsx";
import { Card } from "@/components/ui/card.tsx";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import PageHeader from "@/components/page-header.tsx";
import Pager, { usePaged } from "@/components/pager.tsx";
import { fmtDateTime } from "@/lib/scores.ts";

// Ngày lọc là ngày giờ Việt Nam (UTC+7) → đổi sang mốc UTC để so với thời gian lưu
const dayStartUtc = (d: string) => (d ? new Date(`${d}T00:00:00+07:00`).toISOString() : undefined);
const dayEndUtc = (d: string) => (d ? new Date(`${d}T23:59:59.999+07:00`).toISOString() : undefined);

function prettyJson(s?: string) {
  if (!s) return "";
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
}

function DataCell({ label, data }: { label: string; data?: string }) {
  if (!data) return <span className="text-muted-foreground">-</span>;
  return (
    <details>
      <summary className="cursor-pointer text-xs text-primary">{label}</summary>
      <pre className="mt-1 max-h-60 max-w-xs overflow-auto whitespace-pre-wrap break-all rounded bg-muted p-2 text-xs">
        {prettyJson(data)}
      </pre>
    </details>
  );
}

export default function AuditLogPage() {
  const { filters, set, reset, active } = useSavedFilters("lich-su-he-thong", { from: "", to: "", q: "", admin: "all", action: "all" });
  const { from, to, q, admin, action } = filters;
  const logs = useQuery(api.auditLogs.list, { from: dayStartUtc(from), to: dayEndUtc(to) });

  const admins = useMemo(() => [...new Set((logs ?? []).map((l) => l.actorName))], [logs]);
  const actions = useMemo(() => [...new Set((logs ?? []).map((l) => l.action))], [logs]);
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (logs ?? []).filter(
      (l) =>
        (admin === "all" || l.actorName === admin) &&
        (action === "all" || l.action === action) &&
        (!term || [l.actorName, l.action, l.entity, l.entityId, l.oldData ?? "", l.newData ?? ""].some((s) => s.toLowerCase().includes(term))),
    );
  }, [logs, q, admin, action]);
  const paged = usePaged(rows, 20);

  return (
    <>
      <PageHeader title="Lịch sử hệ thống" description="Nhật ký thao tác của Admin - chỉ xem, không thể sửa hoặc xóa" />
      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-2 border-b p-4 lg:flex-row lg:flex-wrap">
          <div className="relative flex-1 lg:min-w-56">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Tìm kiếm..." value={q} onChange={(e) => set({ q: e.target.value })} />
          </div>
          <Select value={admin} onValueChange={(v) => set({ admin: v })}>
            <SelectTrigger className="lg:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Mọi Admin</SelectItem>
              {admins.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={action} onValueChange={(v) => set({ action: v })}>
            <SelectTrigger className="lg:w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Mọi hành động</SelectItem>
              {actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
            </SelectContent>
          </Select>
          <Input type="date" className="lg:w-40" value={from} onChange={(e) => set({ from: e.target.value })} aria-label="Từ ngày" />
          <Input type="date" className="lg:w-40" value={to} onChange={(e) => set({ to: e.target.value })} aria-label="Đến ngày" />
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
                <TableHead>Thời gian</TableHead>
                <TableHead>Admin</TableHead>
                <TableHead>Hành động</TableHead>
                <TableHead>Đối tượng</TableHead>
                <TableHead>Dữ liệu trước</TableHead>
                <TableHead>Dữ liệu sau</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs === undefined && (
                <TableRow><TableCell colSpan={6}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
              )}
              {paged.rows.map((l) => (
                <TableRow key={l._id} className="align-top">
                  <TableCell className="whitespace-nowrap">{fmtDateTime(l.at)}</TableCell>
                  <TableCell>{l.actorName}</TableCell>
                  <TableCell>{l.action}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{l.entity}</TableCell>
                  <TableCell><DataCell label="Xem" data={l.oldData} /></TableCell>
                  <TableCell><DataCell label="Xem" data={l.newData} /></TableCell>
                </TableRow>
              ))}
              {logs !== undefined && rows.length === 0 && (
                <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">Chưa có nhật ký</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <Pager {...paged} />
      </Card>
      <p className="mt-2 text-xs text-muted-foreground">Hiển thị tối đa 1.000 thao tác mới nhất trong khoảng ngày đã chọn.</p>
    </>
  );
}
