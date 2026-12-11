import { describe, expect, it } from "vitest";
import { buildMonthlyReport } from "./monthly-report.ts";
import type { Adjustment, Driver, PassTx } from "./types.ts";

const mk = (id: string, code: string): Driver => ({
  id, code, joinDate: "2026-01-01", zaloName: code, fullName: "", birthYear: "", phone: "", vehicleType: "", vehicleColor: "",
  seats: "", plate: "", address: "", memberType: "", status: "", note: "",
});
const drivers = [mk("a", "TX01"), mk("b", "TX02")];
const pass = (id: string, date: string, points: number, cancelled = false): PassTx => ({ id, date, passerId: "a", receiverId: "b", points, content: "", cancelled });
const adj: Adjustment = { id: "j", date: "2026-10-05", driverId: "b", direction: "add", points: 1, reason: "x", note: "" };

describe("buildMonthlyReport", () => {
  const r = buildMonthlyReport(drivers, [pass("1", "2026-09-30", 3), pass("2", "2026-10-02", 2), pass("3", "2026-10-03", 5, true)], [adj], "2026-10");
  it("đầu kỳ cộng dồn tháng trước, cuối kỳ khớp công thức, bỏ Pass hủy khỏi điểm", () => {
    const a = r.summary.find((x) => x["Mã tài xế"] === "TX01")!;
    expect(a).toMatchObject({ "Số dư đầu kỳ": 3, "Điểm Pass": 2, "Số dư cuối kỳ": 5 });
    const b = r.summary.find((x) => x["Mã tài xế"] === "TX02")!;
    expect(b).toMatchObject({ "Số dư đầu kỳ": -3, "Điểm Nhận": 2, "Điều chỉnh tăng": 1, "Số dư cuối kỳ": -4 });
  });
  it("sheet chi tiết chỉ lấy đúng tháng, Pass hủy được ghi rõ", () => {
    expect(r.passes.map((p) => p["Trạng thái"])).toEqual(["Hiệu lực", "Đã hủy"]);
    expect(r.adjustments).toHaveLength(1);
  });
});
