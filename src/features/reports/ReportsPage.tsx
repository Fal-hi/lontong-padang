import { useEffect, useId, useMemo, useState } from "react";
import {
  PageContainer,
  FilterChip,
  ChartCustomTooltip,
} from "../../components";
import { useOrderStore } from "../../stores/orderStore";
import { useNavStore } from "../../stores/navStore";
import { ORDER_SOURCES } from "../../constants";
import {
  addDays,
  computeDaySummary,
  formatChartYAxis,
  formatCompact,
  formatCurrency,
  toDayKey,
  todayKey,
} from "../../utils";
import { BarChart } from "@mantine/charts";
import { FileBarChartIcon, ChevronRightIcon, InfoIcon } from "../../utils/icons";
import { useAuthStore } from "../../stores/authStore";
import { reportService } from "../../services/supabaseService";
import { isSupabaseConfigured } from "../../lib/supabase";
import type { DailySalesSummary } from "../../types";

type Period = "today" | "week" | "month" | "all";

const PERIODS: Array<{ key: Period; label: string }> = [
  { key: "today", label: "Harian" },
  { key: "week", label: "Mingguan" },
  { key: "month", label: "Bulanan" },
  { key: "all", label: "Semua" },
];

function periodLabel(period: Period): string {
  const fmt = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  switch (period) {
    case "today":
      return `Hari ini (${fmt.format(new Date())})`;
    case "week":
      return `7 hari terakhir (${fmt.format(addDays(new Date(), -6))} – ${fmt.format(
        new Date(),
      )})`;
    case "month": {
      const now = new Date();
      const month = new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
      }).format(now);
      return `Bulan ini (${month})`;
    }
    case "all":
      return "Semua data tercatat";
  }
}

export default function ReportsPage() {
  const navigate = useNavStore((s) => s.navigate);
  const user = useAuthStore((s) => s.user);
  const orders = useOrderStore((s) => s.orders);
  const [period, setPeriod] = useState<Period>("today");
  const uid = useId();

  const isStaff = user?.role === "staff";
  const isOwner = user?.role === "owner" || user?.role === "super_admin";

  const dateRange = useMemo(() => {
    const today = todayKey();
    if (period === "today") return { from: today, to: today };
    if (period === "week")
      return { from: toDayKey(addDays(new Date(), -6)), to: today };
    if (period === "month")
      return { from: `${today.slice(0, 7)}-01`, to: today };
    return { from: toDayKey(addDays(new Date(), -365)), to: today };
  }, [period]);

  const isLongPeriod = period === "month" || period === "all";
  const [rpcSalesSummary, setRpcSalesSummary] = useState<DailySalesSummary[]>(
    [],
  );
  const [rpcBestSelling, setRpcBestSelling] = useState<
    Array<{ menuId: string; name: string; quantity: number }>
  >([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    if (isLongPeriod) {
      void reportService
        .fetchSalesSummary(dateRange.from, dateRange.to)
        .then(setRpcSalesSummary);
      void reportService
        .fetchBestSellingMenu(dateRange.from, dateRange.to)
        .then((res) => {
          setRpcBestSelling(
            res.map((r) => ({
              menuId: r.menuId,
              name: r.name,
              quantity: r.quantity,
            })),
          );
        });
    }
  }, [isLongPeriod, dateRange.from, dateRange.to]);

  const filteredOrders = useMemo(() => {
    const today = todayKey();
    const weekStart = toDayKey(addDays(new Date(), -6));
    const monthPrefix = today.slice(0, 7);
    return orders.filter((o) => {
      if (period === "today") return o.dayKey === today;
      if (period === "week") return o.dayKey >= weekStart;
      if (period === "month") return o.dayKey.startsWith(monthPrefix);
      return true;
    });
  }, [orders, period]);

  const filteredOrdersSummary = useMemo(
    () => computeDaySummary(filteredOrders),
    [filteredOrders],
  );

  const summary = useMemo(() => {
    if (isLongPeriod && rpcSalesSummary.length > 0) {
      const totalOrders = rpcSalesSummary.reduce(
        (s, r) => s + r.totalOrders,
        0,
      );
      const grossSales = rpcSalesSummary.reduce((s, r) => s + r.grossSales, 0);
      const completedCount = rpcSalesSummary.reduce(
        (s, r) => s + r.completedCount,
        0,
      );
      const completedSales = rpcSalesSummary.reduce(
        (s, r) => s + r.completedSales,
        0,
      );
      const cancelledCount = rpcSalesSummary.reduce(
        (s, r) => s + r.cancelledCount,
        0,
      );
      const cancelledAmount = rpcSalesSummary.reduce(
        (s, r) => s + r.cancelledAmount,
        0,
      );
      const unpaidCount = rpcSalesSummary.reduce(
        (s, r) => s + r.unpaidCount,
        0,
      );
      const unpaidAmount = rpcSalesSummary.reduce(
        (s, r) => s + r.unpaidAmount,
        0,
      );
      const avgOrderValue =
        totalOrders > 0 ? Math.round(grossSales / totalOrders) : 0;
      return {
        ...filteredOrdersSummary,
        totalOrders,
        grossSales,
        completedCount,
        completedSales,
        cancelledCount,
        cancelledAmount,
        unpaidCount,
        unpaidAmount,
        avgOrderValue,
      };
    }
    return filteredOrdersSummary;
  }, [isLongPeriod, rpcSalesSummary, filteredOrdersSummary]);

  const bestSelling = useMemo(() => {
    if (isLongPeriod && rpcBestSelling.length > 0) {
      return rpcBestSelling.slice(0, 5);
    }
    const map = new Map<string, { name: string; quantity: number }>();
    for (const order of filteredOrders) {
      if (order.status === "dibatalkan") continue;
      for (const item of order.items) {
        const cur = map.get(item.menuId);
        if (cur) cur.quantity += item.quantity;
        else
          map.set(item.menuId, {
            name: item.menuName,
            quantity: item.quantity,
          });
      }
    }
    return [...map.entries()]
      .map(([menuId, v]) => ({ menuId, ...v }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);
  }, [isLongPeriod, rpcBestSelling, filteredOrders]);

  const chartSeries = useMemo(() => {
    if (isLongPeriod && rpcSalesSummary.length > 0) {
      return rpcSalesSummary
        .slice()
        .reverse()
        .map((r) => ({
          date: new Intl.DateTimeFormat("id-ID", {
            day: "2-digit",
            month: "short",
          }).format(new Date(`${r.dayKey}T00:00:00`)),
          penjualan: r.grossSales,
          selesai: r.completedSales,
        }));
    }
    const daysCount = period === "today" ? 1 : 7;
    return Array.from({ length: daysCount }, (_, i) => {
      const dayKey = toDayKey(addDays(new Date(), i - (daysCount - 1)));
      const s = computeDaySummary(orders.filter((o) => o.dayKey === dayKey));
      return {
        date: new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(
          new Date(`${dayKey}T00:00:00`),
        ),
        penjualan: s.grossSales,
        selesai: s.completedSales,
      };
    });
  }, [isLongPeriod, rpcSalesSummary, period, orders]);

  const ledger = [
    { label: "Total Pesanan", value: summary.totalOrders },
    { label: "Selesai", value: summary.completedCount },
    { label: "Dibatalkan", value: summary.cancelledCount },
    { label: "Belum Dibayar", value: summary.unpaidCount },
  ];
  const maxSales = Math.max(1, ...ORDER_SOURCES.map((src) => summary.byPlatform[src.value].sales));
  const chartTitle = isLongPeriod
    ? `Grafik Penjualan (${periodLabel(period)})`
    : "Pendapatan 7 Hari Terakhir";

  return (
    <PageContainer>
      <header className="screen-head">
        <h1 className="screen-title">Laporan Penjualan</h1>
        {isStaff && <span className="tag tag--note">Staff</span>}
      </header>

      <div className="flex flex-col gap-1">
        <div className="chip-row" role="group" aria-label="Periode">
          {PERIODS.map((p) => (
            <FilterChip
              key={p.key}
              active={period === p.key}
              label={p.label}
              onClick={() => setPeriod(p.key)}
            />
          ))}
        </div>
        <p className="text-sm text-ink-2" aria-live="polite">
          {periodLabel(period)}
        </p>
      </div>

      {isOwner && isLongPeriod && (
        <p className="notice">
          <InfoIcon size={18} aria-hidden="true" />
          <span>
            Menampilkan data omzet &amp; grafik untuk rentang &gt; 7 hari yang dihimpun dari server
            melalui <span className="mono">get_sales_summary</span>.
          </span>
        </p>
      )}

      <div className="hero-fig">
        <span className="hero-fig__label">Gross Penjualan</span>
        <span className="hero-fig__value">{formatCurrency(summary.grossSales)}</span>
        <span className="hero-fig__note">
          Rata-rata pesanan {formatCurrency(summary.avgOrderValue)}
        </span>
      </div>

      <div className="ledger ledger--nav">
        {ledger.map((cell) => (
          <button
            key={cell.label}
            type="button"
            className="ledger__cell"
            onClick={() => navigate("orders")}
          >
            <span className="ledger__label">{cell.label}</span>
            <span className="ledger__value">{cell.value}</span>
          </button>
        ))}
      </div>

      <section className="section" aria-labelledby={`${uid}-chart`}>
        <h2 id={`${uid}-chart`} className="section-title">
          {chartTitle}
        </h2>
        <div className="chart-card">
          <ul className="chart-legend">
            <li>
              <span
                className="chart-legend__key"
                style={{ background: "var(--color-chart-context)" }}
                aria-hidden="true"
              />
              Gross
            </li>
            <li>
              <span
                className="chart-legend__key"
                style={{ background: "var(--color-chart-strong)" }}
                aria-hidden="true"
              />
              Selesai
            </li>
          </ul>
          <BarChart
            h={220}
            data={chartSeries}
            dataKey="date"
            series={[
              { name: "penjualan", color: "var(--color-chart-context)", label: "Gross" },
              { name: "selesai", color: "var(--color-chart-strong)", label: "Selesai" },
            ]}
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
                  seriesLabels={{ penjualan: "Gross", selesai: "Selesai" }}
                  valueFormatter={(v) => formatCurrency(Number(v))}
                />
              ),
              allowEscapeViewBox: { x: false, y: false },
              offset: 8,
              wrapperStyle: { zIndex: 40, pointerEvents: "none" },
            }}
            xAxisProps={{ tickMargin: 8, tick: { fontSize: 12, fill: "var(--color-muted)" } }}
            yAxisProps={{
              tickFormatter: (v: number) => formatChartYAxis(Number(v)),
              tick: { fontSize: 12, fill: "var(--color-muted)" },
              width: 44,
            }}
            barChartProps={{ margin: { top: 8, right: 12, left: -8, bottom: 0 }, barGap: 2, barSize: 16 }}
            valueFormatter={(v) => formatCompact(Number(v))}
            barProps={{ radius: [4, 4, 0, 0] }}
          />
          <details className="chart-table">
            <summary>Lihat sebagai tabel</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">Tanggal</th>
                  <th scope="col">Gross</th>
                  <th scope="col">Selesai</th>
                </tr>
              </thead>
              <tbody>
                {chartSeries.map((d, i) => (
                  <tr key={`${d.date}-${i}`}>
                    <td>{d.date}</td>
                    <td>{formatCurrency(d.penjualan)}</td>
                    <td>{formatCurrency(d.selesai)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </div>
      </section>

      <section className="section" aria-labelledby={`${uid}-platform`}>
        <h2 id={`${uid}-platform`} className="section-title">
          Total per Platform
        </h2>
        <ul className="list">
          {ORDER_SOURCES.map((source) => {
            const data = summary.byPlatform[source.value];
            return (
              <li key={source.value}>
                <button
                  type="button"
                  className="row"
                  onClick={() => navigate("orders")}
                  aria-label={`Lihat pesanan ${source.label}: ${data.orders} pesanan, ${formatCurrency(data.sales)}`}
                >
                  <span className="row__name">{source.label}</span>
                  <span className="row__value">{formatCurrency(data.sales)}</span>
                  <span className="meter" aria-hidden="true">
                    <span
                      className="meter__fill"
                      style={{ width: `${Math.round((data.sales / maxSales) * 100)}%` }}
                    />
                  </span>
                  <span className="row__meta">
                    <span>{data.orders} pesanan</span>
                    <span>{data.cancelled} dibatalkan</span>
                    <span>{data.unpaid} belum dibayar</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="section" aria-labelledby={`${uid}-top`}>
        <h2 id={`${uid}-top`} className="section-title">
          Menu Terlaris
        </h2>
        {bestSelling.length === 0 ? (
          <p className="list__empty list">Tidak ada data penjualan untuk periode ini.</p>
        ) : (
          <ol className="list">
            {bestSelling.map((item, i) => (
              <li key={item.menuId}>
                <button type="button" className="row row--rank" onClick={() => navigate("menu")}>
                  <span className="row__no">{i + 1}</span>
                  <span className="row__name">{item.name}</span>
                  <span className="row__value">{item.quantity} pcs</span>
                  <ChevronRightIcon size={18} className="row__chev" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="notice">
        <FileBarChartIcon size={18} aria-hidden="true" />
        <span>
          Laporan dihitung dari data pesanan yang tercatat. Gross tidak memperhitungkan biaya
          layanan/komisi platform.
        </span>
      </p>
    </PageContainer>
  );
}
