import { lazy, Suspense, useState, useEffect } from "react";
import type { ComponentType, LazyExoticComponent, ReactNode } from "react";
import { useAuthStore } from "./stores/authStore";
import { useNavStore } from "./stores/navStore";
import { useOrderStore } from "./stores/orderStore";
import { useMenuStore } from "./stores/menuStore";
import { useStoreStore } from "./stores/storeStore";
import SplashScreen from "./features/auth/SplashScreen";
import AppLayout from "./layout/AppLayout";
import ToastContainer from "./components/ToastContainer";
import ScreenSkeleton from "./components/ui/Skeleton";
import ScreenErrorBoundary from "./components/ui/ScreenErrorBoundary";
import { SPLASH_DURATION_MS } from "./constants";
import type { NavPage } from "./types";
import { isBlockingConfigError } from "./lib/supabase";
import Logo from "./components/Logo";
import { AlertTriangleIcon } from "./utils/icons";

// Every screen is its own chunk: the cashier's phone downloads only what it opens.
const LoginPage = lazy(() => import("./features/auth/LoginPage"));
const DashboardPage = lazy(() => import("./features/dashboard/DashboardPage"));
const OrdersPage = lazy(() => import("./features/orders/OrdersPage"));
const NewOrderPage = lazy(() => import("./features/orders/NewOrderPage"));
const OrderDetailPage = lazy(() => import("./features/orders/OrderDetailPage"));
const MenuPage = lazy(() => import("./features/menu/MenuPage"));
const CalculatorPage = lazy(
  () => import("./features/calculator/CalculatorPage"),
);
const ReportsPage = lazy(() => import("./features/reports/ReportsPage"));
const SettingsPage = lazy(() => import("./features/settings/SettingsPage"));

const pageMap: Record<NavPage, LazyExoticComponent<ComponentType>> = {
  dashboard: DashboardPage,
  orders: OrdersPage,
  menu: MenuPage,
  calculator: CalculatorPage,
  reports: ReportsPage,
  settings: SettingsPage,
};

export default function App() {
  const [showingSplash, setShowingSplash] = useState(!import.meta.env.DEV);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const checkSession = useAuthStore((s) => s.checkSession);
  const syncOrders = useOrderStore((s) => s.syncOrdersFromSupabase);
  const syncMenu = useMenuStore((s) => s.syncMenuFromSupabase);
  const syncStore = useStoreStore((s) => s.syncStoreFromSupabase);
  const currentPage = useNavStore((s) => s.currentPage);
  const orderDetailId = useNavStore((s) => s.orderDetailId);
  const isNewOrderOpen = useNavStore((s) => s.isNewOrderOpen);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    if (isAuthenticated) {
      void syncOrders();
      void syncMenu();
      void syncStore();
    }
  }, [isAuthenticated, syncOrders, syncMenu, syncStore]);

  useEffect(() => {
    const timer = setTimeout(() => setShowingSplash(false), SPLASH_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  if (isBlockingConfigError) {
    return (
      <div className="full-notice">
        <div className="full-notice__card" role="alert">
          <Logo size="md" />
          <p className="alert__title">
            <AlertTriangleIcon size={20} aria-hidden="true" />
            Konfigurasi Supabase Diperlukan
          </p>
          <p className="text-ink-2">
            Variabel lingkungan <code>VITE_SUPABASE_URL</code> dan{" "}
            <code>VITE_SUPABASE_ANON_KEY</code> belum diatur pada file{" "}
            <code>.env</code>.
          </p>
          <div className="flex flex-col gap-2">
            <p className="font-medium">Panduan Pengembang:</p>
            <ol className="list-decimal">
              <li>
                Salin <code>.env.example</code> ke <code>.env</code>
              </li>
              <li>Isi URL dan anon key dari Supabase</li>
              <li>
                Atau aktifkan mode demo: <code>VITE_USE_MOCK=true</code> di
                development
              </li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  // screenKey resets the error boundary when the cashier moves to another screen.
  const inLayout = (
    variant: "tabs" | "task",
    screenKey: string,
    page: ReactNode,
  ) => (
    <AppLayout variant={variant}>
      <ScreenErrorBoundary key={screenKey}>
        <Suspense fallback={<ScreenSkeleton />}>{page}</Suspense>
      </ScreenErrorBoundary>
    </AppLayout>
  );

  let content: ReactNode;

  if (showingSplash) {
    content = <SplashScreen />;
  } else if (!isAuthenticated) {
    content = (
      <ScreenErrorBoundary fullScreen>
        <Suspense fallback={<ScreenSkeleton rows={2} />}>
          <LoginPage />
        </Suspense>
      </ScreenErrorBoundary>
    );
  } else if (currentPage === "orders" && isNewOrderOpen) {
    content = inLayout("task", "new-order", <NewOrderPage />);
  } else if (currentPage === "orders" && orderDetailId) {
    content = inLayout("task", `order-${orderDetailId}`, <OrderDetailPage />);
  } else {
    const Page = pageMap[currentPage] ?? DashboardPage;
    content = inLayout("tabs", currentPage, <Page />);
  }

  return (
    <>
      <ToastContainer />
      {content}
    </>
  );
}
