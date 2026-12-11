import { describe, expect, it } from "vitest";
import { buildRanking, compareCode, sortRows } from "./ranking.ts";

const r = (code: string, passCount: number, receiveCount: number, balance = 0) => ({ code, passCount, receiveCount, balance });
const data = [r("TX001", 10, 2, 8), r("TX002", 8, 8, 0), r("TX003", 5, 12, -2), r("TX004", 15, 1, 8)];

describe("sắp xếp", () => {
  it("mã tự nhiên", () => {
    const codes = ["TX100", "TX9", "TX010", "TX002"].sort(compareCode);
    expect(codes).toEqual(["TX002", "TX9", "TX010", "TX100"]);
  });
  it("Z → A và điểm, đồng điểm theo mã A → Z", () => {
    expect(sortRows(data, "code-desc").map((x) => x.code)).toEqual(["TX004", "TX003", "TX002", "TX001"]);
    expect(sortRows(data, "score-desc").map((x) => x.code)).toEqual(["TX001", "TX004", "TX002", "TX003"]);
    expect(sortRows(data, "score-asc").map((x) => x.code)).toEqual(["TX003", "TX002", "TX001", "TX004"]);
  });
});

describe("xếp hạng", () => {
  it("Admin: toàn bộ tài xế", () => {
    expect(buildRanking(data, "pass").map((x) => [x.code, x.value])).toEqual([["TX004", 15], ["TX001", 10], ["TX002", 8], ["TX003", 5]]);
    expect(buildRanking(data, "receive").map((x) => x.code)).toEqual(["TX003", "TX002", "TX001", "TX004"]);
    expect(buildRanking(data, "activity").map((x) => [x.code, x.value, x.rank])).toEqual([
      ["TX003", 17, 1], ["TX002", 16, 2], ["TX004", 16, 2], ["TX001", 12, 4],
    ]);
  });
  it("Public: xếp hạng lại sau khi loại nhóm ẩn", () => {
    const pub = data.filter((x) => x.code === "TX002" || x.code === "TX003");
    expect(buildRanking(pub, "pass").map((x) => [x.rank, x.code])).toEqual([[1, "TX002"], [2, "TX003"]]);
    expect(buildRanking(pub, "receive").map((x) => [x.rank, x.code])).toEqual([[1, "TX003"], [2, "TX002"]]);
    expect(buildRanking(pub, "activity").map((x) => [x.rank, x.code])).toEqual([[1, "TX003"], [2, "TX002"]]);
  });
  it("đồng hạng 1,2,2,4 và bỏ người 0 lượt", () => {
    const t = [r("A", 10, 0), r("B", 8, 0), r("C", 8, 0), r("D", 5, 0), r("E", 0, 3)];
    expect(buildRanking(t, "pass").map((x) => [x.rank, x.code])).toEqual([[1, "A"], [2, "B"], [2, "C"], [4, "D"]]);
  });
});
