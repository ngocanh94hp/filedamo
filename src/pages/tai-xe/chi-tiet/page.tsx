import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, CarFront, History, IdCard, Pencil, Phone, StickyNote, Trophy } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, EmptyContent } from "@/components/ui/empty.tsx";
import { useStore } from "@/lib/store.tsx";
import { computeScores, currentYm, fmtDate, fmtPoints, fmtSigned } from "@/lib/scores.ts";
import { cn } from "@/lib/utils.ts";
import DriverDialog from "../_components/driver-dialog.tsx";

const RECENT = 10;

type Entry = { key: string; date: string; kind: "PASS" | "NHẬN" | "ĐIỀU CHỈNH" | "SAN ĐIỂM"; delta: number; title: string; sub: string };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="break-words text-sm font-medium">{children || "-"}</div>
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: typeof IdCard; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm uppercase tracking-wide text-muted-foreground">
          <Icon className="size-4" /> {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default function DriverDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { drivers, passes, adjustments, transfers, config } = useStore();
  const [editOpen, setEditOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const driver = drivers.find((d) => d.id === id);
  const back = `/tai-xe${(location.state as { search?: string } | null)?.search ? `?${(location.state as { search: string }).search}` : ""}`;

  const data = useMemo(() => {
    if (!driver) return null;
    const codeOf = (did: string) => drivers.find((d) => d.id === did)?.code ?? "?";
    const mine = passes.filter((p) => !p.cancelled && (p.passerId === driver.id || p.receiverId === driver.id));
    const passed = mine.filter((p) => p.passerId === driver.id);
    const received = mine.filter((p) => p.receiverId === driver.id);
    // Số dư luôn tính từ lịch sử (cộng dồn), cùng hàm với Bảng điểm
    const balance = computeScores(drivers, passes, adjustments, currentYm()).find((r) => r.driver.id === driver.id)?.balance ?? 0;
    const entries: Entry[] = [
      ...mine.map((p): Entry =>
        p.passerId === driver.id
          ? { key: p.id, date: p.date, kind: "PASS", delta: p.points, title: `PASS → ${codeOf(p.receiverId)}`, sub: p.content }
          : { key: p.id, date: p.date, kind: "NHẬN", delta: -p.points, title: `NHẬN ← ${codeOf(p.passerId)}`, sub: p.content },
      ),
      ...adjustments
        .filter((a) => a.driverId === driver.id && !a.cancelled)
        .map((a): Entry => {
          const delta = a.direction === "add" ? a.points : -a.points;
          const tr = a.transferId ? transfers.find((t) => t.id === a.transferId) : undefined;
          if (!tr) return { key: a.id, date: a.date, kind: "ĐIỀU CHỈNH", delta, title: `ĐIỀU CHỈNH · ${a.reason}`, sub: a.note };
          // Hiển thị rõ chiều san điểm cho từng bên
          const title = tr.fromId === driver.id
            ? `San ${fmtPoints(tr.points)} điểm cho ${codeOf(tr.toId)}`
            : `Nhận san ${fmtPoints(tr.points)} điểm từ ${codeOf(tr.fromId)}`;
          return { key: a.id, date: a.date, kind: "SAN ĐIỂM", delta, title, sub: `${tr.code} · ${tr.content}` };
        }),
    ].sort((x, y) => y.date.localeCompare(x.date));
    return {
      balance,
      passCount: passed.length,
      receiveCount: received.length,
      passPoints: passed.reduce((s, p) => s + p.points, 0),
      receivePoints: received.reduce((s, p) => s + p.points, 0),
      entries,
    };
  }, [driver, drivers, passes, adjustments, transfers]);

  if (!driver || !data) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon"><IdCard /></EmptyMedia>
          <EmptyTitle>Không tìm thấy tài xế</EmptyTitle>
          <EmptyDescription>Tài xế không tồn tại hoặc đã bị xóa.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild size="sm"><Link to="/tai-xe">Về danh sách</Link></Button>
        </EmptyContent>
      </Empty>
    );
  }

  const shown = showAll ? data.entries : data.entries.slice(0, RECENT);
  const name = driver.zaloName || driver.fullName || driver.code;

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm">
        <Link to={back}><ArrowLeft className="size-4" /> Quay lại danh sách</Link>
      </Button>

      <Card>
        <CardContent className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <Avatar className="size-28 shrink-0">
            {driver.avatar && <AvatarImage src={driver.avatar} alt={name} className="object-cover" />}
            <AvatarFallback className="text-4xl">{name.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-semibold text-primary">{driver.code}</p>
            <h1 className="break-words text-2xl font-bold">{driver.zaloName}</h1>
            <p className="text-muted-foreground">{driver.fullName}</p>
            <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
              <Badge variant={driver.status === config.activeStatus ? "default" : "secondary"}>{driver.status}</Badge>
              <Badge variant="secondary">{driver.memberType}</Badge>
            </div>
          </div>
          <Button onClick={() => setEditOpen(true)} className="w-full sm:w-auto">
            <Pencil className="size-4" /> Chỉnh sửa thông tin
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Thông tin cá nhân" icon={IdCard}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Mã tài xế">{driver.code}</Field>
            <Field label="Tên Zalo">{driver.zaloName}</Field>
            <Field label="Họ tên">{driver.fullName}</Field>
            <Field label="Năm sinh">{driver.birthYear}</Field>
            <Field label="Số điện thoại">
              {driver.phone && (
                <a href={`tel:${driver.phone}`} className="inline-flex items-center gap-1 text-primary">
                  <Phone className="size-3" /> {driver.phone}
                </a>
              )}
            </Field>
            <Field label="Ngày tham gia">{fmtDate(driver.joinDate)}</Field>
            <Field label="Loại thành viên">{driver.memberType}</Field>
            <Field label="Trạng thái">{driver.status}</Field>
            <div className="col-span-2"><Field label="Địa chỉ">{driver.address}</Field></div>
          </div>
        </Section>

        <Section title="Thông tin xe" icon={CarFront}>
          <div className="space-y-4">
            <div className="rounded-lg border-2 bg-muted/50 py-3 text-center">
              <p className="text-xs text-muted-foreground">Biển số xe</p>
              <p className="text-2xl font-bold tracking-wider">{driver.plate || "-"}</p>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Field label="Loại xe">{driver.vehicleType}</Field>
              <Field label="Màu xe">{driver.vehicleColor}</Field>
              <Field label="Số chỗ">{driver.seats}</Field>
            </div>
          </div>
        </Section>

        <Section title="Hoạt động & Điểm" icon={Trophy}>
          <div className="space-y-4">
            <div className="rounded-lg bg-muted/50 py-3 text-center">
              <p className="text-xs text-muted-foreground">Số dư điểm hiện tại</p>
              <p className={cn("text-3xl font-bold", data.balance < 0 ? "text-destructive" : "text-emerald-600")}>
                {fmtSigned(data.balance)}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Số lần Pass">{String(data.passCount)}</Field>
              <Field label="Số lần Nhận">{String(data.receiveCount)}</Field>
              <Field label="Tổng điểm Pass">{fmtPoints(data.passPoints)}</Field>
              <Field label="Tổng điểm Nhận">{fmtPoints(data.receivePoints)}</Field>
            </div>
          </div>
        </Section>

        {driver.note && (
          <Section title="Ghi chú (nội bộ)" icon={StickyNote}>
            <p className="whitespace-pre-wrap break-words text-sm">{driver.note}</p>
          </Section>
        )}
      </div>

      <Section title="Lịch sử hoạt động gần đây" icon={History}>
        {shown.length === 0 && <p className="text-sm text-muted-foreground">Chưa có hoạt động nào.</p>}
        <div className="divide-y">
          {shown.map((e) => (
            <div key={e.key} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">{fmtDate(e.date)}</p>
                <p className="break-words text-sm font-medium">{e.title}</p>
                {e.sub && <p className="break-words text-xs text-muted-foreground">{e.sub}</p>}
              </div>
              <Badge variant={e.delta < 0 ? "destructive" : "default"}>{fmtSigned(e.delta)}</Badge>
            </div>
          ))}
        </div>
        {data.entries.length > RECENT && (
          <Button variant="ghost" size="sm" className="mt-3" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Thu gọn" : `Xem toàn bộ lịch sử (${data.entries.length})`}
          </Button>
        )}
      </Section>

      <DriverDialog key={`edit-${editOpen}`} open={editOpen} onOpenChange={setEditOpen} driver={driver} />
    </div>
  );
}
