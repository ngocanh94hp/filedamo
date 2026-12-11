import { describe, expect, it } from "vitest";
import { computeScores, vnDate } from "./scores.ts";
import type { Adjustment, Driver, PassTx } from "./types.ts";

const drv = (id: string) => ({ id, code: id }) as Driver;
const pass = (date: string, passerId: string, receiverId: string, points: number, cancelled = false) =>
  ({ id: `${date}${points}`, date, passerId, receiverId, points, cancelled }) as PassTx;
const adj = (date: string, driverId: string, direction: "add" | "sub", points: number) =>
  ({ id: `${date}${points}${direction}`, date, driverId, direction, points }) as Adjustment;

const drivers = [drv("A"), drv("B")];
const bal = (rows: ReturnType<typeof computeScores>, id: string) => rows.find((r) => r.driver.id === id)!;

describe("số dư cộng dồn qua tháng", () => {
  // A: tháng 9 Pass 10, Nhận 15, điều chỉnh +2 => -3
  const passes = [pass("2026-09-10", "A", "B", 10), pass("2026-09-12", "B", "A", 15), pass("2026-09-13", "A", "B", 99, true)];
  const adjs = [adj("2026-09-20", "A", "add", 2)];

  it("cuối tháng 9 = -3, Pass đã hủy không tính", () => {
    expect(bal(computeScores(drivers, passes, adjs, "2026-09"), "A").balance).toBe(-3);
  });
  it("tháng 10 không phát sinh: đầu kỳ và cuối kỳ vẫn -3", () => {
    const r = bal(computeScores(drivers, passes, adjs, "2026-10"), "A");
    expect(r.opening).toBe(-3);
    expect(r.balance).toBe(-3);
  });
  it("Pass +2 rồi nạp +5 => -1 rồi +4", () => {
    const p2 = [...passes, pass("2026-10-05", "A", "B", 2)];
    expect(bal(computeScores(drivers, p2, adjs, "2026-10"), "A").balance).toBe(-1);
    const a2 = [...adjs, adj("2026-10-06", "A", "add", 5)];
    expect(bal(computeScores(drivers, p2, a2, "2026-10"), "A").balance).toBe(4);
  });
  it("giao dịch tháng sau không ảnh hưởng tháng trước", () => {
    const p2 = [...passes, pass("2026-11-01", "A", "B", 7)];
    expect(bal(computeScores(drivers, p2, adjs, "2026-10"), "A").balance).toBe(-3);
  });
});

describe("múi giờ Việt Nam", () => {
  it("00:30 ngày 01/10 giờ VN (17:30 UTC ngày 30/09) thuộc 01/10/2026", () => {
    expect(vnDate(new Date("2026-09-30T17:30:00Z"))).toBe("2026-10-01");
  });
});

describe("san điểm", () => {
  it("điều chỉnh đã hủy không tính vào đầu kỳ, tăng/giảm; san điểm không đổi Pass/Nhận", () => {
    const live = { ...adj("2026-09-05", "A", "sub", 2), transferId: "t1" };
    const liveB = { ...adj("2026-09-05", "B", "add", 2), transferId: "t1" };
    const dead = [{ ...live, cancelled: true, id: "x" }, { ...liveB, cancelled: true, id: "y" }];
    const sep = computeScores(drivers, [], [live, liveB], "2026-09");
    expect(bal(sep, "A")).toMatchObject({ adjustDown: 2, passPoints: 0, receivePoints: 0, passCount: 0, balance: -2 });
    expect(bal(sep, "B")).toMatchObject({ adjustUp: 2, balance: 2 });
    expect(bal(computeScores(drivers, [], [live, liveB], "2026-10"), "A")).toMatchObject({ opening: -2, balance: -2 });
    expect(bal(computeScores(drivers, [], dead, "2026-10"), "A").balance).toBe(0);
    expect(bal(computeScores(drivers, [], dead, "2026-09"), "B").adjustUp).toBe(0);
  });
});
