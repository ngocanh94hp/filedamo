import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, Search } from "lucide-react";
import ConfirmDialog, { type ConfirmRequest } from "@/components/confirm-dialog.tsx";
import { buildMonthlyReport, exportMonthlyReport } from "@/lib/monthly-report.ts";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Card } from "@/components/ui/card.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table.tsx";
import RankingList from "@/components/ranking-list.tsx";
import SortSelect from "@/components/sort-select.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { sortRows, type SortKey } from "@/lib/ranking.ts";
import PageHeader from "@/components/page-header.tsx";
import MonthSelect from "@/components/month-select.tsx";
import Pager, { usePaged } from "@/components/pager.tsx";
import { useStore } from "@/lib/store.tsx";
import { computeScores, currentYm, fmtPoints, fmtSigned } from "@/lib/scores.ts";
import { exportExcel } from "@/lib/excel.ts";
import { cn } from "@/lib/utils.ts";

export default function ScoreboardPage() {
  const { drivers, passes, adjustments } = useStore();
  const [ym, setYm] = useState(currentYm());
  const [q, setQ] = useState("");
  const [sign, setSign] = useState("all");
  const [sort, setSort] = useState<SortKey>("code-asc");
  const [tab, setTab] = useState("scores");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const askReport = () => {
    const report = buildMonthlyReport(drivers, passes, adjustments, ym);
    setConfirm({
      title: `Xuất báo cáo tháng ${ym.slice(5)}/${ym.slice(0, 4)}?`,
      description: `File Excel gồm 3 sheet: Tổng hợp (${report.summary.length} tài xế), Giao dịch Pass (${report.passes.length}), Điều chỉnh điểm (${report.adjustments.length}). Không chứa số điện thoại hay địa chỉ.`,
      confirmLabel: "Xuất báo cáo",
      onConfirm: () => {
        exportMonthlyReport(report, ym);
        setConfirm(null);
      },
    });
  };

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = computeScores(drivers, passes, adjustments, ym)
      .filter((r) => !term || [r.driver.code, r.driver.zaloName, r.driver.fullName].some((s) => s.toLowerCase().includes(term)))
      .filter((r) => (sign === "neg" ? r.balance < 0 : sign === "pos" ? r.balance > 0 : true))
    return sortRows(list.map((r) => ({ ...r, code: r.driver.code })), sort);
  }, [drivers, passes, adjustments, ym, q, sign, sort]);
  // Xếp hạng Admin: toàn bộ tài xế, không áp dụng ẩn công khai
  const rankItems = useMemo(
    () =>
      computeScores(drivers, passes, adjustments, ym).map((r) => ({
        id: r.driver.id,
        code: r.driver.code,
        name: r.driver.zaloName,
        avatarUrl: r.driver.avatar,
        passCount: r.passCount,
        receiveCount: r.receiveCount,
      })),
    [drivers, passes, adjustments, ym],
  );
  const paged = usePaged(rows, 10);

  const doExport = () =>
    exportExcel(
      `bang-diem-${ym}`,
      rows.map((r) => ({
        "Mã tài xế": r.driver.code,
        "Tên tài xế": r.driver.zaloName,
        "Số lần Pass": r.passCount,
        "Số lần Nhận": r.receiveCount,
        "Số dư đầu kỳ": r.opening,
        "Điểm Pass": r.passPoints,
        "Điểm Nhận": r.receivePoints,
        "Điều chỉnh tăng": r.adjustUp,
        "Điều chỉnh giảm": r.adjustDown,
        "Số dư cuối kỳ": r.balance,
      })),
    );

  return (
    <>
      <PageHeader
        title="Bảng điểm"
        description="Cuối kỳ = Đầu kỳ + Pass - Nhận + Điều chỉnh tăng - Điều chỉnh giảm"
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={doExport}>
              <Download className="size-4" /> Xuất Excel
            </Button>
            <Button onClick={askReport}>
              <FileSpreadsheet className="size-4" /> Báo cáo tháng
            </Button>
          </div>
        }
      />
      <Tabs value={tab} onValueChange={setTab} className="mb-3">
        <TabsList>
          <TabsTrigger value="scores">Bảng điểm</TabsTrigger>
          <TabsTrigger value="ranking">Bảng xếp hạng</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "ranking" && (
        <div className="space-y-3">
          <MonthSelect value={ym} onChange={setYm} />
          <RankingList items={rankItems} />
        </div>
      )}
      {tab === "scores" && (
      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-2 border-b p-4 sm:flex-row">
          <MonthSelect value={ym} onChange={setYm} />
          <SortSelect value={sort} onChange={setSort} />
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Tìm tài xế..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select value={sign} onValueChange={setSign}>
            <SelectTrigger className="sm:w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả số dư</SelectItem>
              <SelectItem value="pos">Điểm dương</SelectItem>
              <SelectItem value="neg">Điểm âm</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã</TableHead>
                <TableHead>Tên tài xế</TableHead>
                <TableHead className="text-right">Đầu kỳ</TableHead>
                <TableHead className="text-right">Điểm Pass</TableHead>
                <TableHead className="text-right">Điểm Nhận</TableHead>
                <TableHead className="text-right">ĐC tăng</TableHead>
                <TableHead className="text-right">ĐC giảm</TableHead>
                <TableHead className="text-right">Cuối kỳ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paged.rows.map((r) => (
                <TableRow key={r.driver.id}>
                  <TableCell className="font-semibold">{r.driver.code}</TableCell>
                  <TableCell>
                    {r.driver.zaloName}
                    <p className="text-xs text-muted-foreground">
                      Pass {r.passCount} · Nhận {r.receiveCount}
                    </p>
                  </TableCell>
                  <TableCell className="text-right">{fmtSigned(r.opening)}</TableCell>
                  <TableCell className="text-right">{fmtPoints(r.passPoints)}</TableCell>
                  <TableCell className="text-right">{fmtPoints(r.receivePoints)}</TableCell>
                  <TableCell className="text-right">{fmtPoints(r.adjustUp)}</TableCell>
                  <TableCell className="text-right">{fmtPoints(r.adjustDown)}</TableCell>
                  <TableCell
                    className={cn("text-right font-bold", r.balance < 0 ? "text-destructive" : r.balance > 0 ? "text-emerald-600" : "")}
                  >
                    {fmtSigned(r.balance)}
                  </TableCell>
                </TableRow>
              ))}
              {paged.rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    Không có dữ liệu
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <Pager {...paged} />
      </Card>
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
