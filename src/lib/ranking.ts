export type SortKey = "code-asc" | "code-desc" | "score-desc" | "score-asc";
export type RankKind = "pass" | "receive" | "activity";

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "code-asc", label: "Mã tài xế A → Z" },
  { value: "code-desc", label: "Mã tài xế Z → A" },
  { value: "score-desc", label: "Điểm cao → thấp" },
  { value: "score-asc", label: "Điểm thấp → cao" },
];

export const RANK_KINDS: { value: RankKind; label: string; unit: string }[] = [
  { value: "pass", label: "Pass nhiều nhất", unit: "lượt Pass" },
  { value: "receive", label: "Nhận nhiều nhất", unit: "lượt Nhận" },
  { value: "activity", label: "Hoạt động nhiều nhất", unit: "lượt hoạt động" },
];

// So sánh tự nhiên: TX9 < TX10 < TX100, kể cả khi độ dài số khác nhau
export function compareCode(a: string, b: string): number {
  return a.localeCompare(b, "vi", { numeric: true, sensitivity: "base" });
}

type Scored = { code: string; balance: number };

export function sortRows<T extends Scored>(rows: T[], key: SortKey): T[] {
  const out = [...rows];
  out.sort((a, b) => {
    if (key === "code-asc") return compareCode(a.code, b.code);
    if (key === "code-desc") return compareCode(b.code, a.code);
    const diff = key === "score-desc" ? b.balance - a.balance : a.balance - b.balance;
    return diff || compareCode(a.code, b.code); // bằng điểm: theo mã A → Z
  });
  return out;
}

type Counted = { code: string; passCount: number; receiveCount: number };

export const rankValue = (r: Counted, kind: RankKind) =>
  kind === "pass" ? r.passCount : kind === "receive" ? r.receiveCount : r.passCount + r.receiveCount;

// Xếp hạng kiểu thi đấu (1, 2, 2, 4). Chỉ gồm người có ít nhất 1 lượt.
// Số lượt chỉ đếm Pass hợp lệ của tháng đang chọn (không tính điều chỉnh/Pass đã hủy).
export function buildRanking<T extends Counted>(rows: T[], kind: RankKind): (T & { rank: number; value: number })[] {
  const list = rows
    .map((r) => ({ ...r, value: rankValue(r, kind) }))
    .filter((r) => r.value >= 1)
    .sort((a, b) => b.value - a.value || compareCode(a.code, b.code));
  let rank = 0;
  return list.map((r, i) => {
    if (i === 0 || r.value !== list[i - 1].value) rank = i + 1;
    return { ...r, rank };
  });
}
