import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.tsx";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useStore } from "@/lib/store.tsx";
import { cn } from "@/lib/utils.ts";

export default function DriverPicker({
  value,
  onChange,
  placeholder = "Chọn tài xế...",
  excludeId,
  activeOnly,
}: {
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  excludeId?: string;
  // Chỉ liệt kê tài xế đang hoạt động (dùng khi tạo giao dịch mới)
  activeOnly?: boolean;
}) {
  const { drivers, config } = useStore();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const selected = drivers.find((d) => d.id === value);
  const term = q.trim().toLowerCase();
  const list = drivers
    .filter((d) => d.id !== excludeId)
    .filter((d) => !activeOnly || d.status === config.activeStatus)
    .filter(
      (d) =>
        !term ||
        [d.code, d.fullName, d.zaloName, d.plate].some((s) => s.toLowerCase().includes(term)),
    )
    .slice(0, 30);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" className="h-10 w-full justify-between font-normal">
          <span className="truncate">
            {selected ? `${selected.code} - ${selected.zaloName}` : placeholder}
          </span>
          <ChevronsUpDown className="size-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Tên, mã TX, tên Zalo, biển số..." value={q} onValueChange={setQ} />
          <CommandList>
            <CommandEmpty>Không tìm thấy tài xế</CommandEmpty>
            {list.map((d) => (
              <CommandItem
                key={d.id}
                value={d.id}
                onSelect={() => {
                  onChange(d.id);
                  setOpen(false);
                  setQ("");
                }}
              >
                <Check className={cn("size-4", value === d.id ? "opacity-100" : "opacity-0")} />
                <div className="min-w-0">
                  <p className="truncate text-sm">
                    <b>{d.code}</b> - {d.zaloName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {d.fullName} · {d.plate}
                  </p>
                </div>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
