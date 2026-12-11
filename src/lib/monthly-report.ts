import * as XLSX from "xlsx";
import { computeScores } from "./scores.ts";
import type { Adjustment, Driver, PassTx } from "./types.ts";

type Row = Record<string, string | number>;
export type MonthlyReport = { summary: Row[]; passes: Row[]; adjustments: Row[] };

const inMonth = (date: string, ym: string) => date.startsWith(ym);

// Dựng dữ liệu báo cáo tháng. Toàn bộ tài xế (Admin xem đủ), Pass đã hủy vẫn liệt kê nhưng ghi rõ trạng thái.
export function buildMonthlyReport(drivers: Driver[], passes: PassTx[], adjustments: Adjustment[], ym: string): MonthlyReport {
  const byId = new Map(drivers.map((d) => [d.id, d]));
  const label = (id: string) => {
    const d = byId.get(id);
    return d ? { code: d.code, name: d.zaloName } : { code: "?", name: "(đã xóa)" };
  };
  const summary = computeScores(drivers, passes, adjustments, ym)
    .sort((a, b) => a.driver.code.localeCompare(b.driver.code, "vi", { numeric: true }))
    .map((r) => ({
      "Mã tài xế": r.driver.code,
      "Tên tài xế": r.driver.zaloName,
      "Số dư đầu kỳ": r.opening,
      "Số lần Pass": r.passCount,
      "Số lần Nhận": r.receiveCount,
      "Điểm Pass": r.passPoints,
      "Điểm Nhận": r.receivePoints,
      "Điều chỉnh tăng": r.adjustUp,
      "Điều chỉnh giảm": r.adjustDown,
      "Số dư cuối kỳ": r.balance,
    }));
  const passRows = passes
    .filter((p) => inMonth(p.date, ym))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => {
      const a = label(p.passerId);
      const b = label(p.receiverId);
      return {
        Ngày: p.date,
        "Mã người Pass": a.code,
        "Người Pass": a.name,
        "Mã người nhận": b.code,
        "Người nhận": b.name,
        Điểm: p.points,
        "Nội dung": p.content,
        "Trạng thái": p.cancelled ? "Đã hủy" : "Hiệu lực",
      };
    });
  const adjRows = adjustments
    .filter((j) => inMonth(j.date, ym))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((j) => {
      const d = label(j.driverId);
      return {
        Ngày: j.date,
        "Mã tài xế": d.code,
        "Tên tài xế": d.name,
        "Loại": j.direction === "add" ? "Tăng" : "Giảm",
        Điểm: j.points,
        "Lý do": j.reason,
        "Ghi chú": j.note,
        "Trạng thái": j.cancelled ? "Đã hủy" : "Hiệu lực",
      };
    });
  return { summary, passes: passRows, adjustments: adjRows };
}

export function exportMonthlyReport(report: MonthlyReport, ym: string) {
  const wb = XLSX.utils.book_new();
  const add = (rows: Row[], name: string, empty: string) =>
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ [empty]: "Không có dữ liệu" }]), name);
  add(report.summary, "Tổng hợp", "Thông báo");
  add(report.passes, "Giao dịch Pass", "Thông báo");
  add(report.adjustments, "Điều chỉnh điểm", "Thông báo");
  XLSX.writeFile(wb, `bao-cao-thang-${ym}.xlsx`);
}
