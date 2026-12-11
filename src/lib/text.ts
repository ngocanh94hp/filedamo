// So sánh không phân biệt hoa/thường, bỏ khoảng trắng thừa
export const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
