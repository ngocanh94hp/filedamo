import { useCallback, useState } from "react";

// Lưu bộ lọc gần dùng trên trình duyệt này để lần sau mở lại không phải chọn lại.
// Chỉ lưu giá trị bộ lọc (không có dữ liệu nghiệp vụ).
export function useSavedFilters<T extends Record<string, string>>(key: string, initial: T) {
  const storageKey = `filters:${key}`;
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        const out = { ...initial };
        for (const k of Object.keys(initial)) {
          const v = (parsed as Record<string, unknown>)[k];
          if (typeof v === "string") (out as Record<string, string>)[k] = v;
        }
        return out;
      }
    } catch {
      // dữ liệu lưu hỏng: dùng mặc định
    }
    return initial;
  });

  const persist = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // trình duyệt chặn lưu: bỏ qua
      }
    },
    [storageKey],
  );

  const set = useCallback((patch: Partial<T>) => persist({ ...value, ...patch }), [persist, value]);
  const reset = useCallback(() => persist(initial), [persist, initial]);
  const active = (Object.keys(initial) as (keyof T)[]).some((k) => value[k] !== initial[k]);
  return { filters: value, set, reset, active };
}
