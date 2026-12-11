import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar.tsx";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";
import { buildRanking, RANK_KINDS, type RankKind } from "@/lib/ranking.ts";

export type RankItem = {
  id: string;
  code: string;
  name: string;
  avatarUrl?: string | null;
  passCount: number;
  receiveCount: number;
};

const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function RankingList({ items }: { items: RankItem[] }) {
  const [kind, setKind] = useState<RankKind>("pass");
  const ranked = buildRanking(items, kind);
  const unit = RANK_KINDS.find((k) => k.value === kind)?.unit ?? "";
  return (
    <div className="space-y-3">
      <Tabs value={kind} onValueChange={(v) => setKind(v as RankKind)}>
        <TabsList className="grid h-auto w-full grid-cols-3">
          {RANK_KINDS.map((k) => (
            <TabsTrigger key={k.value} value={k.value} className="whitespace-normal py-1.5 text-xs sm:text-sm">
              {k.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {ranked.length === 0 && <p className="py-10 text-center text-muted-foreground">Chưa có hoạt động trong tháng này.</p>}
      {ranked.map((r) => (
        <div key={r.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
          <span className="w-8 shrink-0 text-center text-xl font-bold">{MEDALS[r.rank] ?? r.rank}</span>
          <Avatar className="size-11 shrink-0">
            {r.avatarUrl && <AvatarImage src={r.avatarUrl} alt={r.name} className="object-cover" />}
            <AvatarFallback>{(r.name || r.code).charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {r.code} · {r.name}
            </p>
            {kind === "activity" && (
              <p className="text-xs text-muted-foreground">
                Pass {r.passCount} · Nhận {r.receiveCount}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xl font-bold">{r.value}</p>
            <p className="text-xs text-muted-foreground">{unit}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
