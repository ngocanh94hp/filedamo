import { useState, type ReactNode } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  ArrowLeftRight,
  History,
  LayoutDashboard,
  Menu,
  Scale,
  Settings,
  SlidersHorizontal,
  Trophy,
  UserPlus,
  Users,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet.tsx";
import { Button } from "@/components/ui/button.tsx";
import { useDataQuery as useQuery } from "@/lib/data-api";
import { api } from "@/lib/data-api";
import NotificationBell from "@/components/notification-bell.tsx";
import { supabase } from "@/lib/supabase.ts";
import { useAuth } from "@/hooks/use-auth.ts";
import { useStore } from "@/lib/store.tsx";
import { cn } from "@/lib/utils.ts";

const NAV = [
  { to: "/tong-quan", label: "Tổng quan", icon: LayoutDashboard },
  { to: "/tai-xe", label: "Quản lý tài xế", icon: Users },
  { to: "/duyet-dang-ky", label: "Duyệt đăng ký", icon: UserPlus },
  { to: "/lich-pass", label: "Lịch Pass", icon: ArrowLeftRight },
  { to: "/bang-diem-admin", label: "Bảng điểm", icon: Trophy },
  { to: "/dieu-chinh-diem", label: "Điều chỉnh điểm", icon: SlidersHorizontal },
  { to: "/cau-hinh", label: "Cấu hình", icon: Settings },
  { to: "/lich-su-he-thong", label: "Lịch sử hệ thống", icon: History },
];

function Brand() {
  const { config } = useStore();
  return (
    <div className="flex items-center gap-3 px-4 py-5">
      {config.logo ? (
        <img src={config.logo} alt="Logo" className="size-9 rounded-lg object-cover" />
      ) : (
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Scale className="size-5" />
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{config.groupName}</p>
        <p className="text-xs text-muted-foreground">Quản lý tài xế & Điểm Pass</p>
      </div>
    </div>
  );
}

function AccountBox() {
  const { user } = useAuth();
  const name = user?.user_metadata?.name || user?.email || "Quản trị viên";
  return (
    <div className="space-y-2 border-t p-3">
      <div className="min-w-0 px-1">
        <p className="truncate text-sm font-medium">{name}</p>
        {user?.email && name !== user.email && (
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        )}
      </div>
      <Button variant="secondary" className="w-full" onClick={() => void supabase.auth.signOut()}>Đăng xuất</Button>
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }): ReactNode {
  const pending = useQuery(api.registrations.pendingCount, {}) ?? 0;
  return (
    <nav className="flex flex-col gap-1 px-3">
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )
          }
        >
          <Icon className="size-4" />
          {label}
          {to === "/duyet-dang-ky" && pending > 0 && (
            <span className="ml-auto rounded-full bg-destructive px-1.5 text-xs font-bold text-white">{pending}</span>
          )}
        </NavLink>
      ))}
      <a
        href="/bang-diem"
        target="_blank"
        rel="noreferrer"
        className="mt-3 flex items-center gap-3 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent"
      >
        <Trophy className="size-4" /> Trang bảng điểm công khai
      </a>
    </nav>
  );
}

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-sidebar md:flex">
        <Brand />
        <div className="flex-1 overflow-y-auto">
          <NavList />
        </div>
        <AccountBox />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b bg-background px-4 py-3 md:hidden">
          <Button variant="ghost" size="icon" onClick={() => setOpen(true)}>
            <Menu className="size-5" />
          </Button>
          <span className="flex-1 truncate text-sm font-semibold">Quản lý tài xế & Điểm Pass</span>
          <NotificationBell />
        </header>
        <div className="hidden justify-end border-b bg-background px-8 py-2 md:flex">
          <NotificationBell />
        </div>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="left" className="w-72 p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <div className="flex h-full flex-col">
              <Brand />
              <div className="flex-1 overflow-y-auto">
                <NavList onNavigate={() => setOpen(false)} />
              </div>
              <AccountBox />
            </div>
          </SheetContent>
        </Sheet>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
