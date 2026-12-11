import type { Adjustment, Driver, PassTx } from "./types.ts";

export type ScoreRow = {
  driver: Driver;
  passCount: number;
  receiveCount: number;
  // Số dư đầu kỳ = kết quả cộng dồn toàn bộ lịch sử trước tháng đang xem
  opening: number;
  passPoints: number;
  receivePoints: number;
  adjustUp: number;
  adjustDown: number;
  // Số dư cuối kỳ = đầu kỳ + Pass - Nhận + tăng - giảm
  balance: number;
};

// Số dư không được lưu: luôn tính từ lịch sử giao dịch (Pass đã hủy không được tính).
// Ngày là chuỗi YYYY-MM-DD nên so sánh chuỗi tương đương so sánh ngày.
export function computeScores(
  drivers: Driver[],
  passes: PassTx[],
  adjustments: Adjustment[],
  ym: string,
): ScoreRow[] {
  const start = `${ym}-01`;
  const end = `${ym}-32`;
  const map = new Map<string, ScoreRow>();
  for (const driver of drivers) {
    map.set(driver.id, {
      driver,
      passCount: 0,
      receiveCount: 0,
      opening: 0,
      passPoints: 0,
      receivePoints: 0,
      adjustUp: 0,
      adjustDown: 0,
      balance: 0,
    });
  }
  for (const p of passes) {
    if (p.cancelled || p.date >= end) continue;
    const a = map.get(p.passerId);
    const b = map.get(p.receiverId);
    if (p.date < start) {
      if (a) a.opening += p.points;
      if (b) b.opening -= p.points;
      continue;
    }
    if (a) {
      a.passCount += 1;
      a.passPoints += p.points;
    }
    if (b) {
      b.receiveCount += 1;
      b.receivePoints += p.points;
    }
  }
  for (const j of adjustments) {
    if (j.cancelled || j.date >= end) continue;
    const r = map.get(j.driverId);
    if (!r) continue;
    const signed = j.direction === "add" ? j.points : -j.points;
    if (j.date < start) r.opening += signed;
    else if (j.direction === "add") r.adjustUp += j.points;
    else r.adjustDown += j.points;
  }
  const rows = [...map.values()];
  for (const r of rows) r.balance = r.opening + r.passPoints - r.receivePoints + r.adjustUp - r.adjustDown;
  return rows;
}

export const fmtPoints = (n: number) => `${+n.toFixed(2)}`;
export const fmtSigned = (n: number) => (n > 0 ? `+${fmtPoints(n)}` : fmtPoints(n));
export const fmtMoney = (n: number) => `${n.toLocaleString("vi-VN")}đ`;

// Mọi ngày nghiệp vụ tính theo giờ Việt Nam (UTC+7), không dùng ngày UTC
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
export const vnDate = (d: Date = new Date()) => new Date(d.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
export const todayStr = () => vnDate();
export const currentYm = () => todayStr().slice(0, 7);

// Thời điểm hiển thị luôn theo giờ Việt Nam
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

export function monthOptions(count = 12) {
  const out: { value: string; label: string }[] = [];
  let y = Number(currentYm().slice(0, 4));
  let m = Number(currentYm().slice(5));
  for (let i = 0; i < count; i++) {
    const mm = String(m).padStart(2, "0");
    out.push({ value: `${y}-${mm}`, label: `Tháng ${mm}/${y}` });
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  return out;
}

export const fmtDate = (s: string) => s.split("-").reverse().join("/");
