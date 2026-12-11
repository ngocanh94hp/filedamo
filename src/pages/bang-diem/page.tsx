import { useMemo, useState } from "react";
import { useDataQuery as useQuery } from "@/lib/data-api";
import { api } from "@/lib/data-api";
import type { Id } from "@/lib/ids";
import { Skeleton } from "@/components/ui/skeleton.tsx";
import { Scale, Search } from "lucide-react";
import { Input } from "@/components/ui/input.tsx";
import { Card, CardContent } from "@/components/ui/card.tsx";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog.tsx";
import RankingList from "@/components/ranking-list.tsx";
import SortSelect from "@/components/sort-select.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { sortRows, type SortKey } from "@/lib/ranking.ts";
import MonthSelect from "@/components/month-select.tsx";
import { currentYm, fmtDate, fmtPoints, fmtSigned } from "@/lib/scores.ts";
import { cn } from "@/lib/utils.ts";

// Trang công khai: chỉ hiển thị mã, tên Zalo và điểm. Không có thông tin cá nhân.
type Row = {
  driverId: Id<"drivers">;
  code: string;
  zaloName: string;
  fullName: string;
  avatarUrl: string | null;
  passCount: number;
  receiveCount: number;
  passPoints: number;
  receivePoints: number;
  opening: number;
  adjustUp: number;
  adjustDown: number;
  balance: number;
};

export default function PublicScoreboard() {
  const [ym, setYm] = useState(currentYm());
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("code-asc");
  const [tab, setTab] = useState("scores");
  const [sel, setSel] = useState<Row | null>(null);
  const scores = useQuery(api.publicScores.scoreboard, { ym });
  const info = useQuery(api.publicScores.info, {});
  const history = useQuery(api.publicScores.driverHistory, sel ? { driverId: sel.driverId, ym } : "skip") ?? [];
  const config = { logo: info?.logoPath ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/group-assets/${info.logoPath}` : undefined, groupName: info?.groupName ?? "" };

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = (scores ?? [])
      .filter((r) => !term || r.code.toLowerCase().includes(term) || r.zaloName.toLowerCase().includes(term) || r.fullName.toLowerCase().includes(term))
    return sortRows(list, sort);
  }, [scores, q, sort]);
  // Dữ liệu đã được backend lọc theo loại thành viên công khai; xếp hạng lại trên danh sách đó
  const rankItems = useMemo(
    () => (scores ?? []).map((r) => ({ id: r.driverId, code: r.code, name: r.zaloName, avatarUrl: r.avatarUrl, passCount: r.passCount, receiveCount: r.receiveCount })),
    [scores],
  );

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="bg-primary px-4 pb-6 pt-8 text-primary-foreground">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          {config.logo ? (
            <img src={config.logo} alt="Logo" className="size-11 rounded-xl object-cover" />
          ) : (
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary-foreground/15">
              <Scale className="size-6" />
            </div>
          )}
          <div>
            <h1 className="text-lg font-bold leading-tight">Bảng điểm Pass</h1>
            <p className="text-sm opacity-80">{config.groupName}</p>
          </div>
        </div>
      </header>
      <main className="mx-auto -mt-3 max-w-2xl space-y-3 px-4 pb-10">
        <Card className="py-3">
          <CardContent className="flex flex-col gap-2 px-3 sm:flex-row">
            <MonthSelect value={ym} onChange={setYm} />
            {tab === "scores" && <SortSelect value={sort} onChange={setSort} />}
            {tab === "scores" && <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Tìm tên hoặc mã TX của bạn..." value={q} onChange={(e) => setQ(e.target.value)} />
            </div>}
          </CardContent>
        </Card>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="scores">Bảng điểm</TabsTrigger>
            <TabsTrigger value="ranking">Bảng xếp hạng</TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === "ranking" && scores !== undefined && <RankingList items={rankItems} />}
        {tab === "scores" && rows.map((r) => (
          <button
            key={r.driverId}
            onClick={() => setSel(r)}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent"
          >
            <Avatar className="size-11 shrink-0">
              {r.avatarUrl && <AvatarImage src={r.avatarUrl} alt={r.zaloName} className="object-cover" />}
              <AvatarFallback>{(r.zaloName || r.fullName || r.code).charAt(0).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {r.code} · {r.zaloName}
              </p>
              <p className="text-xs text-muted-foreground">
                Pass {r.passCount} · Nhận {r.receiveCount}
              </p>
            </div>
            <div className="text-right">
              <p className={cn("text-xl font-bold", r.balance < 0 ? "text-destructive" : "text-emerald-600")}>
                {fmtSigned(r.balance)}
              </p>
              <p className="text-xs text-muted-foreground">điểm</p>
            </div>
          </button>
        ))}
        {scores === undefined && <Skeleton className="h-20 w-full" />}
        {tab === "scores" && scores !== undefined && rows.length === 0 && <p className="py-10 text-center text-muted-foreground">Không tìm thấy tài xế</p>}
      </main>
      <Dialog open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {sel?.code} · {sel?.zaloName}
            </DialogTitle>
          </DialogHeader>
          {sel && (
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              {[
                ["Đầu kỳ", fmtSigned(sel.opening)],
                ["Pass", fmtPoints(sel.passPoints)],
                ["Nhận", fmtPoints(sel.receivePoints)],
                ["Điều chỉnh +", fmtPoints(sel.adjustUp)],
                ["Điều chỉnh -", fmtPoints(sel.adjustDown)],
                ["Cuối kỳ", fmtSigned(sel.balance)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-muted p-2">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <b>{value}</b>
                </div>
              ))}
            </div>
          )}
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.key} className="flex items-start gap-3 border-b pb-2 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{h.text}</p>
                  {h.sub && <p className="truncate text-xs text-muted-foreground">{h.sub}</p>}
                  <p className="text-xs text-muted-foreground">{fmtDate(h.date)}</p>
                </div>
                <Badge variant={h.delta < 0 ? "destructive" : "default"}>{fmtSigned(h.delta)}</Badge>
              </div>
            ))}
            {history.length === 0 && <p className="text-sm text-muted-foreground">Chưa có phát sinh trong tháng này.</p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
