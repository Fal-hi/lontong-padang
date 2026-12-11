import { useId, useMemo, useState } from "react";
import { AreaChart } from "@mantine/charts";
import {
  PageContainer,
  SectionTitle,
  FilterChip,
  ChartCustomTooltip,
  OrderCard,
} from "../../components";
import BottomSheet from "../../components/ui/BottomSheet";
import { useOrderStore, useDaySummary } from "../../stores/orderStore";
import { useNavStore } from "../../stores/navStore";
import { useAuthStore } from "../../stores/authStore";
import { useStoreStore } from "../../stores/storeStore";
import { notify } from "../../stores/notificationStore";
import type { OrderStatus, PaymentStatus } from "../../types";
import {
  addDays,
  computeDaySummary,
  formatChartYAxis,
  formatCompact,
  formatCurrency,
  getGreeting,
  todayKey,
  toDayKey,
  todayLabel,
} from "../../utils";
import {
  ORDER_SOURCES,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from "../../constants";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  LockIcon,
  LockOpenIcon,
} from "../../utils/icons";

const AXIS_TICK = { fontSize: 12, fill: "var(--color-muted)" };

export default function DashboardPage() {
  const navigate = useNavStore((s) => s.navigate);
  const navigateWithOrderFilter = useNavStore((s) => s.navigateWithOrderFilter);
  const openOrderDetail = useNavStore((s) => s.openOrderDetail);
  const allOrders = useOrderStore((s) => s.orders);
  const closeDay = useOrderStore((s) => s.closeDay);
  const user = useAuthStore((s) => s.user);
  const store = useStoreStore((s) => s.store);
  const uid = useId();

  const [closeOpen, setCloseOpen] = useState(false);
  const [closeError, setCloseError] = useState("");
  const [closeDone, setCloseDone] = useState(false);
  const [dashStatusFilter, setDashStatusFilter] = useState<OrderStatus | "all">("all");
  const [dashPaymentFilter, setDashPaymentFilter] = useState<PaymentStatus | "all">("all");

  const today = todayLabel();
  const todayDayKey = todayKey();
  const { orders: todayOrders, isClosed } = useDaySummary(todayDayKey);
  const todaySummary = useMemo(() => computeDaySummary(todayOrders), [todayOrders]);

  const isOwner = user?.role === "owner" || user?.role === "super_admin";

  const popularItems = useMemo(() => {
    const map = new Map<string, { name: string; quantity: number }>();
    for (const order of todayOrders) {
      if (order.status === "dibatalkan") continue;
      for (const item of order.items) {
        const cur = map.get(item.menuId);
        if (cur) cur.quantity += item.quantity;
        else map.set(item.menuId, { name: item.menuName, quantity: item.quantity });
      }
    }
    return [...map.entries()]
      .map(([menuId, v]) => ({ menuId, ...v }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [todayOrders]);

  const filteredDashboardOrders = useMemo(() => {
    return todayOrders
      .filter((o) => {
        if (dashStatusFilter !== "all" && o.status !== dashStatusFilter) return false;
        if (dashPaymentFilter !== "all" && o.paymentStatus !== dashPaymentFilter) return false;
        return true;
      })
      .sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());
  }, [todayOrders, dashStatusFilter, dashPaymentFilter]);

  const weekSeries = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const dayKey = toDayKey(addDays(new Date(), i - 6));
      const summary = computeDaySummary(allOrders.filter((o) => o.dayKey === dayKey));
      return {
        date: new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(
          new Date(`${dayKey}T00:00:00`),
        ),
        penjualan: summary.grossSales,
        pesanan: summary.totalOrders,
      };
    });
  }, [allOrders]);

  const handleCloseDay = () => {
    setCloseError("");
    const res = closeDay(todayDayKey);
    if (!res.ok) {
      setCloseError(res.error ?? "Gagal menutup hari");
      notify.error(res.error ?? "Gagal menutup hari", "Tutup Hari Gagal");
      return;
    }
    setCloseDone(true);
    notify.success(
      "Hari transaksi berhasil ditutup. Laporan tersimpan dan transaksi terkunci.",
      "Tutup Hari Berhasil",
    );
  };

  const firstName = user?.fullName?.split(" ")[0] ?? "Pengguna";
  const maxPlatformSales = Math.max(
    1,
    ...ORDER_SOURCES.map((s) => todaySummary.byPlatform[s.value].sales),
  );
  const completedPct =
    todaySummary.totalOrders > 0
      ? Math.round((todaySummary.completedCount / todaySummary.totalOrders) * 100)
      : 0;
  const filtersOn = dashStatusFilter !== "all" || dashPaymentFilter !== "all";

  const ledger = [
    {
      label: "Pesanan",
      value: todaySummary.totalOrders,
      go: () => navigateWithOrderFilter({ status: "all", payment: "all", date: "today" }),
    },
    {
      label: "Selesai",
      value: todaySummary.completedCount,
      go: () => navigateWithOrderFilter({ status: "selesai", payment: "all", date: "today" }),
    },
    {
      label: "Dibatalkan",
      value: todaySummary.cancelledCount,
      go: () => navigateWithOrderFilter({ status: "dibatalkan", payment: "all", date: "today" }),
    },
    {
      label: "Belum Dibayar",
      value: todaySummary.unpaidCount,
      go: () =>
        navigateWithOrderFilter({ payment: "belum_dibayar", status: "all", date: "today" }),
    },
  ];

  return (
    <PageContainer>
      <header className="screen-head">
        <div className="screen-head__text">
          <h1 className="screen-title">
            {getGreeting()}, {firstName}
          </h1>
          <p className="screen-head__sub">{store.name}, ringkasan hari ini</p>
        </div>
        {isClosed ? (
          <span className="tag tag--void">
            <LockIcon size={16} aria-hidden="true" /> Hari ditutup
          </span>
        ) : (
          <span className="tag tag--done">
            <LockOpenIcon size={16} aria-hidden="true" /> Hari berjalan
          </span>
        )}
      </header>

      <button type="button" className="hero-fig" onClick={() => navigate("reports")}>
        <span className="hero-fig__label">
          Pendapatan Hari Ini
          <ChevronRightIcon size={16} aria-hidden="true" />
        </span>
        <span className="hero-fig__value">{formatCurrency(todaySummary.grossSales)}</span>
        <span className="hero-fig__note">
          Rata-rata pesanan {formatCurrency(todaySummary.avgOrderValue)}
        </span>
      </button>

      <div className="ledger ledger--nav">
        {ledger.map((cell) => (
          <button key={cell.label} type="button" className="ledger__cell" onClick={cell.go}>
            <span className="ledger__label">{cell.label}</span>
            <span className="ledger__value">{cell.value}</span>
          </button>
        ))}
      </div>

      <section className="section" aria-labelledby={`${uid}-platform`}>
        <h2 id={`${uid}-platform`} className="section-title">
          Penjualan per Platform
        </h2>
        <ul className="list">
          {ORDER_SOURCES.map((source) => {
            const data = todaySummary.byPlatform[source.value];
            return (
              <li key={source.value}>
                <button
                  type="button"
                  className="row"
                  onClick={() => navigateWithOrderFilter({ source: source.value, date: "today" })}
                  aria-label={`Lihat pesanan ${source.label}: ${data.orders} pesanan, ${formatCurrency(data.sales)}`}
                >
                  <span className="row__name">{source.label}</span>
                  <span className="row__value">{formatCompact(data.sales)}</span>
                  <span className="meter" aria-hidden="true">
                    <span
                      className="meter__fill"
                      style={{ width: `${Math.round((data.sales / maxPlatformSales) * 100)}%` }}
                    />
                  </span>
                  <span className="row__meta">
                    <span>{data.orders} pesanan</span>
                    <span>{data.cancelled > 0 ? `${data.cancelled} dibatalkan` : "Semua lancar"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="section" aria-labelledby={`${uid}-week`}>
        <h2 id={`${uid}-week`} className="section-title">
          Ringkasan Penjualan (7 Hari)
        </h2>
        <div className="chart-card">
          <AreaChart
            h={200}
            data={weekSeries}
            dataKey="date"
            series={[{ name: "penjualan", color: "var(--color-chart-strong)", label: "Pendapatan" }]}
            curveType="monotone"
            strokeWidth={2}
            fillOpacity={0.12}
            withGradient={false}
            dotProps={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)" }}
            activeDotProps={{ r: 5, strokeWidth: 2, stroke: "var(--color-surface)" }}
            tickLine="none"
            gridAxis="x"
            gridColor="var(--color-rule)"
            textColor="var(--color-muted)"
            strokeDasharray="0"
            withTooltip
            tooltipAnimationDuration={0}
            tooltipProps={{
              content: (props) => (
                <ChartCustomTooltip
                  {...props}
                  seriesLabels={{ penjualan: "Pendapatan" }}
                  valueFormatter={(v) => formatCurrency(Number(v))}
                />
              ),
              allowEscapeViewBox: { x: false, y: false },
              offset: 8,
              wrapperStyle: { zIndex: 40, pointerEvents: "none" },
            }}
            xAxisProps={{ tickMargin: 8, tick: AXIS_TICK }}
            yAxisProps={{
              tickFormatter: (v: number) => formatChartYAxis(Number(v)),
              tick: AXIS_TICK,
              width: 44,
            }}
            areaChartProps={{ margin: { top: 8, right: 12, left: -8, bottom: 0 } }}
            valueFormatter={(v) => formatCompact(Number(v))}
          />
          <details className="chart-table">
            <summary>Lihat sebagai tabel</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">Hari</th>
                  <th scope="col">Pesanan</th>
                  <th scope="col">Pendapatan</th>
                </tr>
              </thead>
              <tbody>
                {weekSeries.map((d, i) => (
                  <tr key={`${d.date}-${i}`}>
                    <td>{d.date}</td>
                    <td>{d.pesanan}</td>
                    <td>{formatCurrency(d.penjualan)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </div>
      </section>

      <section className="section" aria-label="Pesanan Hari Ini">
        <SectionTitle
          title="Pesanan Hari Ini"
          actionLabel="Buka di Menu Pesanan"
          onAction={() =>
            navigateWithOrderFilter({
              status: dashStatusFilter,
              payment: dashPaymentFilter,
              date: "today",
            })
          }
        />
        <div className="flex flex-col gap-1">
          <div className="chip-row" role="group" aria-label="Status">
            {ORDER_STATUS_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.value}
                active={dashStatusFilter === opt.value}
                label={opt.label}
                onClick={() => setDashStatusFilter(opt.value as OrderStatus | "all")}
              />
            ))}
          </div>
          <div className="chip-row" role="group" aria-label="Pembayaran">
            {PAYMENT_STATUS_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.value}
                active={dashPaymentFilter === opt.value}
                label={opt.label}
                onClick={() => setDashPaymentFilter(opt.value as PaymentStatus | "all")}
              />
            ))}
          </div>
        </div>
        <div className="result-row">
          <p className="text-sm text-ink-2" aria-live="polite">
            {filteredDashboardOrders.length} pesanan
          </p>
          {filtersOn && (
            <button
              type="button"
              className="btn btn--text"
              onClick={() => {
                setDashStatusFilter("all");
                setDashPaymentFilter("all");
              }}
            >
              Reset
            </button>
          )}
        </div>
        {filteredDashboardOrders.length === 0 ? (
          <p className="list__empty list">Tidak ada pesanan yang sesuai filter.</p>
        ) : (
          <ul className="order-list">
            {filteredDashboardOrders.slice(0, 3).map((order) => (
              <li key={order.id}>
                <OrderCard order={order} onClick={() => openOrderDetail(order.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section" aria-labelledby={`${uid}-top`}>
        <h2 id={`${uid}-top`} className="section-title">
          Penjualan Terlaris Hari Ini
        </h2>
        {popularItems.length === 0 ? (
          <p className="list__empty list">Belum ada penjualan hari ini.</p>
        ) : (
          <ol className="list">
            {popularItems.map((item, i) => (
              <li key={item.menuId}>
                <button
                  type="button"
                  className="row row--rank"
                  onClick={() => navigate("menu")}
                >
                  <span className="row__no">{i + 1}</span>
                  <span className="row__name">{item.name}</span>
                  <span className="row__value">{item.quantity} terjual</span>
                  <ChevronRightIcon size={18} className="row__chev" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="section" aria-labelledby={`${uid}-close`}>
        <h2 id={`${uid}-close`} className="section-title">
          Penutupan Hari
        </h2>
        <div className="panel">
          <p className="text-sm text-ink-2">
            {isClosed
              ? "Hari ini sudah ditutup. Transaksi selesai bersifat read-only."
              : `Rangkuman hari ini ${today} sebelum ditutup.`}
          </p>
          <dl className="totals">
            <dt>Gross</dt>
            <dd>{formatCurrency(todaySummary.grossSales)}</dd>
            <dt>Selesai</dt>
            <dd>{formatCurrency(todaySummary.completedSales)}</dd>
            <dt>Dibatalkan</dt>
            <dd>{formatCurrency(todaySummary.cancelledAmount)}</dd>
            <dt>Belum dibayar</dt>
            <dd>{formatCurrency(todaySummary.unpaidAmount)}</dd>
          </dl>
          {!isClosed && (
            <div className="flex flex-col gap-2">
              <p className="flex items-baseline justify-between gap-3 text-sm">
                <span>
                  {todaySummary.completedCount} dari {todaySummary.totalOrders} pesanan selesai
                  {todaySummary.cancelledCount > 0
                    ? `, ${todaySummary.cancelledCount} dibatalkan`
                    : ""}
                </span>
                <span className="font-medium num">{completedPct}%</span>
              </p>
              <span
                className="meter"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={completedPct}
                aria-label="Pesanan selesai hari ini"
              >
                <span className="meter__fill" style={{ width: `${completedPct}%` }} />
              </span>
            </div>
          )}
          {isOwner && (
            <button
              type="button"
              className="btn btn--secondary btn--block"
              aria-haspopup="dialog"
              onClick={() => {
                setCloseError("");
                setCloseDone(false);
                setCloseOpen(true);
              }}
            >
              <LockIcon size={20} aria-hidden="true" />
              Tutup Hari
            </button>
          )}
        </div>
      </section>

      <BottomSheet
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        title="Tutup Hari Ini?"
        testId="close-day-sheet"
        footer={
          <>
            <button type="button" className="btn btn--quiet" onClick={() => setCloseOpen(false)}>
              {closeDone ? "Tutup" : "Batal"}
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleCloseDay}
              disabled={closeDone}
            >
              Konfirmasi Tutup
            </button>
          </>
        }
      >
        <p className="sheet__desc">
          Setelah ditutup, transaksi selesai hari ini bersifat permanen (read-only). Koreksi tetap
          dimungkinkan dengan alasan dan tercatat di audit. Pastikan semua pesanan berstatus
          Selesai/Dibatalkan.
        </p>
        <dl className="totals">
          <dt>Gross</dt>
          <dd>{formatCurrency(todaySummary.grossSales)}</dd>
          <dt>Selesai ({todaySummary.completedCount} pesanan)</dt>
          <dd>{formatCurrency(todaySummary.completedSales)}</dd>
          <dt>Dibatalkan</dt>
          <dd>{todaySummary.cancelledCount} pesanan</dd>
        </dl>
        {closeError && (
          <div className="alert" role="alert">
            <p className="alert__title">
              <AlertCircleIcon size={18} aria-hidden="true" />
              Hari belum ditutup
            </p>
            <p>{closeError}</p>
          </div>
        )}
        {closeDone && (
          <p className="notice" role="status">
            <CheckCircleIcon size={18} aria-hidden="true" />
            <span>Hari berhasil ditutup. Transaksi hari ini terkunci.</span>
          </p>
        )}
      </BottomSheet>
    </PageContainer>
  );
}
