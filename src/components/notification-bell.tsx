import { useDataQuery as useQuery } from "@/lib/data-api";
import { Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/data-api";
import { Button } from "@/components/ui/button.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import { fmtDateTime } from "@/lib/scores.ts";

// Thông báo lưu trong database nên mọi Admin thấy cùng một danh sách
export default function NotificationBell() {
  const navigate = useNavigate();
  const count = useQuery(api.registrations.pendingCount, {}) ?? 0;
  const items = useQuery(api.registrations.notifications, {}) ?? [];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Thông báo">
          <Bell className="size-5" />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
              {count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <p className="border-b p-3 text-sm font-semibold">Thông báo ({count} chờ duyệt)</p>
        <div className="max-h-80 overflow-y-auto">
          {items.length === 0 && <p className="p-4 text-sm text-muted-foreground">Chưa có thông báo.</p>}
          {items.map((n) => (
            <button
              key={n._id}
              className="block w-full cursor-pointer border-b p-3 text-left text-sm last:border-0 hover:bg-accent"
              onClick={() => navigate(`/duyet-dang-ky?id=${n.registrationId}`)}
            >
              <p className="font-medium">{n.message}</p>
              <p className="text-xs text-muted-foreground">{fmtDateTime(n.createdAt)}</p>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
