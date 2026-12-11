import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useDataQuery as useQuery } from "@/lib/data-api";
import { Activity, AlertTriangle, ArrowLeftRight, ClipboardCheck, Coins, TrendingDown, Users } from "lucide-react";
import { api } from "@/lib/data-api";
import { DailyChart, MonthlyChart, type DayPoint, type MonthPoint } from "./_components/dashboard-charts.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card.tsx";
import { Badge } from "@/components/ui/badge.tsx";
import PageHeader from "@/components/page-header.tsx";
import { useStore } from "@/lib/store.tsx";
import { computeScores, currentYm, fmtPoints } from "@/lib/scores.ts";

const DEEP_NEGATIVE = -10;

function shiftYm(ym: string, back: number): string {
  const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)) - 1 - back, 1));
  return d.toISOString().slice(0, 7);
}

export default function Index() {
  const pending = useQuery(api.registrations.pendingCount, {}) ?? 0;
  const { drivers, passes, adjustments, config } = useStore();
  const ym = currentYm();
  const stats = useMemo(() => {
    const monthPasses = passes.filter((p) => !p.cancelled && p.date.startsWith(ym));
    const scores = computeScores(drivers, passes, adjustments, ym);
    const top = [...scores]
      .map((s) => ({ ...s, total: s.passCount + s.receiveCount }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
    const days = Number(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0)).getUTCDate());
    const daily: DayPoint[] = Array.from({ length: days }, (_, i) => ({ label: String(i + 1), count: 0, points: 0 }));
    for (const p of monthPasses) {
      const d = daily[Number(p.date.slice(8, 10)) - 1];
      if (d) {
        d.count += 1;
        d.points += p.points;
      }
    }
    const monthly: MonthPoint[] = Array.from({ length: 6 }, (_, i) => {
      const m = shiftYm(ym, 5 - i);
      return { label: `${m.slice(5)}/${m.slice(2, 4)}`, count: passes.filter((p) => !p.cancelled && p.date.startsWith(m)).length };
    });
    const deepNegative = scores.filter((s) => s.balance <= DEEP_NEGATIVE).sort((a, b) => a.balance - b.balance);
    return {
      daily,
      monthly,
      deepNegative,
      count: monthPasses.length,
      points: monthPasses.reduce((s, p) => s + p.points, 0),
      negative: scores.filter((s) => s.balance < 0).length,
      top,
    };
  }, [drivers, passes, adjustments, ym]);

  const cards = [
    { label: "Tổng tài xế", value: drivers.length, icon: Users },
    {
      label: "Tài xế đang hoạt động",
      value: drivers.filter((d) => d.status === config.activeStatus).length,
      icon: Activity,
    },
    { label: "Giao dịch Pass trong tháng", value: stats.count, icon: ArrowLeftRight },
    { label: "Tổng điểm giao dịch", value: fmtPoints(stats.points), icon: Coins },
    { label: "Tài xế âm điểm", value: stats.negative, icon: TrendingDown },
  ];

  return (
    <>
      <PageHeader title="Tổng quan" description={`Số liệu tháng ${ym.slice(5)}/${ym.slice(0, 4)}`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardContent className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {(pending > 0 || stats.deepNegative.length > 0) && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {pending > 0 && (
            <Link to="/duyet-dang-ky" className="flex items-center gap-3 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
              <ClipboardCheck className="size-5 shrink-0 text-amber-600" />
              <span><b>{pending}</b> yêu cầu đang chờ duyệt. Bấm để xử lý.</span>
            </Link>
          )}
          {stats.deepNegative.length > 0 && (
            <div className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
              <span>
                <b>{stats.deepNegative.length}</b> tài xế âm từ {Math.abs(DEEP_NEGATIVE)} điểm trở lên:{" "}
                {stats.deepNegative.slice(0, 5).map((s) => `${s.driver.code} (${fmtPoints(s.balance)})`).join(", ")}
                {stats.deepNegative.length > 5 ? "..." : ""}
              </span>
            </div>
          )}
        </div>
      )}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <DailyChart data={stats.daily} />
        <MonthlyChart data={stats.monthly} />
      </div>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Top tài xế hoạt động nhiều nhất</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {stats.top.map((t, i) => (
            <div key={t.driver.id} className="flex items-center gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {t.driver.code} - {t.driver.zaloName}
                </p>
                <p className="text-xs text-muted-foreground">
                  Pass {t.passCount} · Nhận {t.receiveCount}
                </p>
              </div>
              <Badge variant="secondary">{t.total} lượt</Badge>
            </div>
          ))}
          {stats.top.every((t) => t.total === 0) && (
            <p className="text-sm text-muted-foreground">Chưa có giao dịch trong tháng này.</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
