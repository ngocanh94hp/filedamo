import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DefaultProviders } from "./components/providers/default.tsx";
import AdminGate from "./components/admin-gate.tsx";
import { DemoBanner } from "./components/demo-banner.tsx";
import AppLayout from "./components/app-layout.tsx";
import { StoreProvider } from "./lib/store.tsx";
import AuthCallback from "./pages/auth/Callback.tsx";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import DriversPage from "./pages/tai-xe/page.tsx";
import DriverDetailPage from "./pages/tai-xe/chi-tiet/page.tsx";
import DriverRegisterPage from "./pages/dang-ky-tai-xe/page.tsx";
import RegistrationsPage from "./pages/duyet-dang-ky/page.tsx";
import PassPage from "./pages/lich-pass/page.tsx";
import ScoreboardPage from "./pages/bang-diem-noi-bo/page.tsx";
import PublicScoreboard from "./pages/bang-diem/page.tsx";
import AdjustmentsPage from "./pages/dieu-chinh-diem/page.tsx";
import AuditLogPage from "./pages/lich-su-he-thong/page.tsx";
import ConfigPage from "./pages/cau-hinh/page.tsx";

export default function App() {
  return (
    <DefaultProviders>
        <DemoBanner />
        <BrowserRouter>
          <Routes>
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/bang-diem" element={<PublicScoreboard />} />
            <Route path="/dang-ky-tai-xe" element={<DriverRegisterPage />} />
            {/* Toàn bộ trang quản trị nằm sau cổng đăng nhập Admin */}
            <Route element={<AdminGate />}>
              <Route element={<StoreProvider><AppLayout /></StoreProvider>}>
                <Route path="/" element={<Index />} />
                <Route path="/tong-quan" element={<Index />} />
                <Route path="/tai-xe" element={<DriversPage />} />
                <Route path="/tai-xe/:id" element={<DriverDetailPage />} />
                <Route path="/duyet-dang-ky" element={<RegistrationsPage />} />
                <Route path="/lich-pass" element={<PassPage />} />
                <Route path="/bang-diem-admin" element={<ScoreboardPage />} />
                <Route path="/dieu-chinh-diem" element={<AdjustmentsPage />} />
                <Route path="/cau-hinh" element={<ConfigPage />} />
                <Route path="/lich-su-he-thong" element={<AuditLogPage />} />
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
    </DefaultProviders>
  );
}
