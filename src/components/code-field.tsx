import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Button } from "@/components/ui/button.tsx";
import { cn } from "@/lib/utils.ts";
import type { CodeState } from "@/hooks/use-code-check.ts";

// Ô nhập mã tài xế kèm trạng thái kiểm tra trùng
export default function CodeField({
  value, onChange, state, onRetry, label = "Mã tài xế",
}: {
  value: string; onChange: (v: string) => void; state: CodeState; onRetry: () => void; label?: string;
}) {
  const taken = state === "taken";
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        value={value}
        placeholder="TX001"
        aria-invalid={taken}
        className={cn(taken && "border-destructive focus-visible:ring-destructive/30")}
        onChange={(e) => onChange(e.target.value)}
      />
      {taken && <p className="text-xs text-destructive">Mã tài xế này đã tồn tại. Vui lòng nhập mã khác.</p>}
      {state === "checking" && <p className="text-xs text-muted-foreground">Đang kiểm tra mã...</p>}
      {state === "unverified" && (
        <p className="text-xs text-destructive">
          Không thể xác minh mã lúc này.{" "}
          <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={onRetry}>Thử lại</Button>
        </p>
      )}
    </div>
  );
}
