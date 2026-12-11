import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import DriverPicker from "@/components/driver-picker.tsx";
import { useStore } from "@/lib/store.tsx";
import { fmtPoints, todayStr } from "@/lib/scores.ts";
import { cn } from "@/lib/utils.ts";

export default function PassForm() {
  const { config, addPass, drivers } = useStore();
  const [passer, setPasser] = useState("");
  const [receiver, setReceiver] = useState("");
  const [preset, setPreset] = useState<number | "other" | null>(null);
  const [custom, setCustom] = useState("");
  const [content, setContent] = useState("");
  const [date, setDate] = useState(todayStr());

  const points = preset === "other" ? parseFloat(custom) : (preset ?? NaN);
  const name = (id: string) => drivers.find((d) => d.id === id)?.code ?? "";

  const reset = (keepDate = true) => {
    setPasser("");
    setReceiver("");
    setPreset(null);
    setCustom("");
    setContent("");
    if (!keepDate) setDate(todayStr());
  };

  const save = async () => {
    if (!passer || !receiver) return toast.error("Vui lòng chọn người Pass và người Nhận");
    if (passer === receiver) return toast.error("Người Pass và người Nhận phải khác nhau");
    if (!(points > 0)) return toast.error("Vui lòng nhập số điểm hợp lệ");
    if (!(await addPass({ date, passerId: passer, receiverId: receiver, points, content: content.trim() }))) return;
    toast.success(`${name(passer)} +${fmtPoints(points)} / ${name(receiver)} -${fmtPoints(points)}`);
    return true;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nhập nhanh giao dịch Pass</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-end">
          <div className="space-y-1.5">
            <Label>Người PASS (+điểm)</Label>
            <DriverPicker activeOnly value={passer} onChange={setPasser} excludeId={receiver} placeholder="Chọn người Pass" />
          </div>
          <ArrowRight className="hidden size-5 text-muted-foreground md:mb-2.5 md:block" />
          <div className="space-y-1.5">
            <Label>Người NHẬN (-điểm)</Label>
            <DriverPicker activeOnly value={receiver} onChange={setReceiver} excludeId={passer} placeholder="Chọn người Nhận" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Điểm</Label>
          <div className="flex flex-wrap items-center gap-2">
            {config.quickPoints.map((p) => (
              <Button
                key={p}
                type="button"
                variant={preset === p ? "default" : "secondary"}
                onClick={() => setPreset(p)}
              >
                {p}
              </Button>
            ))}
            <Button
              type="button"
              variant={preset === "other" ? "default" : "secondary"}
              onClick={() => setPreset("other")}
            >
              Khác
            </Button>
            <Input
              type="number"
              step="0.25"
              min="0"
              placeholder="Nhập điểm"
              className={cn("w-32", preset !== "other" && "hidden")}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <div className="space-y-1.5">
            <Label>Nội dung Pass</Label>
            <Textarea
              rows={2}
              placeholder="VD: Pass khách Sài Gòn - Cần Thơ 7h"
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Ngày giao dịch</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        {passer && receiver && points > 0 && (
          <p className="rounded-lg bg-muted p-3 text-sm">
            {name(passer)} <b className="text-emerald-600">+{fmtPoints(points)}</b> · {name(receiver)}{" "}
            <b className="text-destructive">-{fmtPoints(points)}</b>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={async () => (await save()) && reset(false)}>Lưu</Button>
          <Button variant="secondary" onClick={async () => (await save()) && reset(true)}>
            Lưu & nhập tiếp
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
