import { useId, useMemo, useState } from 'react';
import { SearchBar, OrderCard, FilterChip, EmptyState } from '../../components';
import BottomSheet from '../../components/ui/BottomSheet';
import { canCancelFromList, takeOrderSearchFocus } from '../../components/orderActions';
import { useOrderStore, useDaySummary } from '../../stores/orderStore';
import { useNavStore } from '../../stores/navStore';
import { useAuthStore } from '../../stores/authStore';
import { notify } from '../../stores/notificationStore';
import { sound } from '../../utils/sound';
import {
  ORDER_SOURCES,
  ORDER_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
} from '../../constants';
import type {
  DateFilter,
  Order,
  OrderStatus,
  PaymentStatus,
} from '../../types';
import {
  addDays,
  computeDaySummary,
  toDayKey,
  todayKey,
} from '../../utils';
import {
  FilterIcon,
  HistoryIcon,
  OrdersIcon,
  SpinnerIcon,
  TrashIcon,
} from '../../utils/icons';

const DATE_FILTERS: Array<{ key: DateFilter; label: string }> = [
  { key: 'today', label: 'Hari Ini' },
  { key: 'yesterday', label: 'Kemarin' },
  { key: 'week', label: 'Minggu Ini' },
  { key: 'all', label: 'Semua' },
];

function weekStartKey(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? 6 : day - 1;
  return toDayKey(addDays(now, -diff));
}

export default function OrdersPage() {
  const orders = useOrderStore((s) => s.orders);
  const openOrderDetail = useNavStore((s) => s.openOrderDetail);
  const openNewOrder = useNavStore((s) => s.openNewOrder);
  const orderFilters = useNavStore((s) => s.orderFilters);
  const setOrderFilter = useNavStore((s) => s.setOrderFilter);
  const navigateWithOrderFilter = useNavStore((s) => s.navigateWithOrderFilter);
  const resetOrderFilters = useNavStore((s) => s.resetOrderFilters);
  const user = useAuthStore((s) => s.user);
  const isStaff = user?.role === 'staff';
  const changeStatus = useOrderStore((s) => s.changeStatus);

  const [cancelModalOrder, setCancelModalOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [actionOrder, setActionOrder] = useState<Order | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  // Orders whose status request is in flight; one card finishing must not re-enable another.
  const [advancingIds, setAdvancingIds] = useState<ReadonlySet<string>>(() => new Set());
  const reasonId = useId();

  const handleConfirmCancel = async () => {
    if (!cancelModalOrder) return;
    if (!cancelReason.trim()) {
      setCancelError('Alasan pembatalan wajib diisi');
      return;
    }
    setCancelling(true);
    setCancelError('');
    const res = await changeStatus(cancelModalOrder.id, 'dibatalkan', cancelReason);
    if (!res.ok) {
      setCancelError(res.error ?? 'Gagal membatalkan pesanan');
      notify.error(res.error ?? 'Gagal membatalkan pesanan', 'Pembatalan Gagal');
      setCancelling(false);
      return;
    }
    notify.danger(`Pesanan #${cancelModalOrder.orderNumber} telah dibatalkan.`, 'Pesanan Dibatalkan');
    setCancelModalOrder(null);
    setCancelReason('');
    setCancelError('');
    setCancelling(false);
  };

  const closeCancel = () => {
    if (cancelling) return;
    setCancelModalOrder(null);
    setCancelReason('');
    setCancelError('');
  };

  const handleAdvance = async (order: Order, next: OrderStatus) => {
    if (advancingIds.has(order.id)) return;
    setAdvancingIds((ids) => new Set(ids).add(order.id));
    const res = await changeStatus(order.id, next);
    setAdvancingIds((ids) => {
      const rest = new Set(ids);
      rest.delete(order.id);
      return rest;
    });
    if (!res.ok) {
      notify.error(res.error ?? 'Gagal mengubah status pesanan', 'Gagal');
      return;
    }
    if (next === 'diproses') {
      sound.notification();
      notify.info(`Pesanan #${order.orderNumber} mulai diproses di dapur.`, 'Pesanan Diproses');
    } else if (next === 'selesai') {
      sound.success();
      notify.success(`Pesanan #${order.orderNumber} telah selesai!`, 'Pesanan Selesai');
    }
  };

  const {
    search,
    date: dateFilter,
    source: sourceFilter,
    status: statusFilter,
    payment: paymentFilter,
  } = orderFilters;

  const today = todayKey();
  const { orders: todayOrders } = useDaySummary(today);
  const todaySummary = useMemo(() => computeDaySummary(todayOrders), [todayOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const wStart = weekStartKey();
    return orders.filter((o) => {
      if (dateFilter === 'today' && o.dayKey !== today) return false;
      if (dateFilter === 'yesterday' && o.dayKey !== toDayKey(addDays(new Date(), -1)))
        return false;
      if (dateFilter === 'week' && o.dayKey < wStart) return false;
      if (sourceFilter !== 'all' && o.source !== sourceFilter) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (paymentFilter !== 'all' && o.paymentStatus !== paymentFilter)
        return false;
      if (q) {
        const haystack = [
          o.orderNumber,
          o.externalOrderNumber ?? '',
          o.customerName ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, dateFilter, sourceFilter, statusFilter, paymentFilter, today]);

  const openCount = todayOrders.filter(
    (o) => o.status === 'baru' || o.status === 'diproses',
  ).length;

  const extraFilterCount = (sourceFilter !== 'all' ? 1 : 0) + (paymentFilter !== 'all' ? 1 : 0);
  const filtersActive =
    statusFilter !== 'all' ||
    paymentFilter !== 'all' ||
    sourceFilter !== 'all' ||
    dateFilter !== 'today' ||
    Boolean(search);

  const ledger: Array<{ key: string; label: string; value: number; pressed: boolean; onClick: () => void }> = [
    {
      key: 'total',
      label: 'Total',
      value: todaySummary.totalOrders,
      pressed: dateFilter === 'today' && statusFilter === 'all' && paymentFilter === 'all',
      onClick: () => navigateWithOrderFilter({ date: 'today', status: 'all', payment: 'all' }),
    },
    {
      key: 'selesai',
      label: 'Selesai',
      value: todaySummary.completedCount,
      pressed: statusFilter === 'selesai',
      onClick: () =>
        navigateWithOrderFilter({
          date: 'today',
          payment: 'all',
          status: statusFilter === 'selesai' ? 'all' : 'selesai',
        }),
    },
    {
      key: 'batal',
      label: 'Batal',
      value: todaySummary.cancelledCount,
      pressed: statusFilter === 'dibatalkan',
      onClick: () =>
        navigateWithOrderFilter({
          date: 'today',
          payment: 'all',
          status: statusFilter === 'dibatalkan' ? 'all' : 'dibatalkan',
        }),
    },
    {
      key: 'unpaid',
      label: 'Belum Bayar',
      value: todaySummary.unpaidCount,
      pressed: paymentFilter === 'belum_dibayar',
      onClick: () =>
        navigateWithOrderFilter({
          date: 'today',
          status: 'all',
          payment: paymentFilter === 'belum_dibayar' ? 'all' : 'belum_dibayar',
        }),
    },
  ];

  return (
    <div className="screen">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="screen-title">Pesanan</h1>
          {isStaff && <span className="tag tag--note">7 hari terakhir</span>}
        </div>
        {openCount > 0 && (
          <span className="tag tag--progress" role="status">
            {openCount} aktif
          </span>
        )}
      </div>

      {isStaff && (
        <p className="notice">
          <HistoryIcon size={18} aria-hidden="true" />
          <span>
            Daftar pesanan dibatasi untuk 7 hari terakhir (kebijakan keamanan peran staff). Riwayat
            omzet lebih lama dapat dilihat di menu Laporan.
          </span>
        </p>
      )}

      <div className="ledger" role="group" aria-label="Ringkasan hari ini">
        {ledger.map((c) => (
          <button
            key={c.key}
            type="button"
            className="ledger__cell"
            aria-pressed={c.pressed}
            onClick={c.onClick}
          >
            <span className="ledger__label">{c.label}</span>
            <span className="ledger__value">{c.value}</span>
          </button>
        ))}
      </div>

      <SearchBar
        value={search}
        onChange={(val) => setOrderFilter('search', val)}
        placeholder="Cari no. pesanan, pelanggan..."
        label="Cari pesanan"
        shouldFocus={takeOrderSearchFocus}
      />

      <div className="flex flex-col gap-1">
        <div className="chip-row" role="group" aria-label="Tanggal">
          {DATE_FILTERS.map((f) => (
            <FilterChip
              key={f.key}
              active={dateFilter === f.key}
              label={f.label}
              onClick={() => setOrderFilter('date', f.key)}
            />
          ))}
        </div>
        <div className="chip-row" role="group" aria-label="Status">
          <button
            type="button"
            className="chip"
            aria-haspopup="dialog"
            onClick={() => setFilterOpen(true)}
          >
            <FilterIcon size={16} aria-hidden="true" />
            Filter
            {extraFilterCount > 0 && <span className="chip__count">{extraFilterCount}</span>}
          </button>
          {ORDER_STATUS_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.value}
              active={statusFilter === opt.value}
              label={opt.label}
              onClick={() => setOrderFilter('status', opt.value as OrderStatus | 'all')}
            />
          ))}
        </div>
      </div>

      <div className="result-row">
        <p className="text-sm text-ink-2" aria-live="polite">
          {filteredOrders.length} pesanan
          {paymentFilter === 'belum_dibayar' && ' belum dibayar'}
          {statusFilter === 'selesai' && ' selesai'}
          {statusFilter === 'dibatalkan' && ' dibatalkan'}
        </p>
        {filtersActive && (
          <button type="button" className="btn btn--text" onClick={resetOrderFilters}>
            Reset filter
          </button>
        )}
      </div>

      {filteredOrders.length > 0 ? (
        <ul className="order-list">
          {filteredOrders.map((order) => (
            <li key={order.id}>
              <OrderCard
                order={order}
                onClick={() => openOrderDetail(order.id)}
                onCancel={(ord) => setActionOrder(ord)}
                isStaff={isStaff}
                onAdvance={handleAdvance}
                advancing={advancingIds.has(order.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<OrdersIcon size={28} />}
          title="Tidak ada pesanan ditemukan"
          description="Coba ubah filter atau buat pesanan baru."
          action={
            filtersActive ? (
              <button type="button" className="btn btn--secondary" onClick={resetOrderFilters}>
                Reset filter
              </button>
            ) : (
              <button type="button" className="btn btn--secondary" onClick={openNewOrder}>
                Buat pesanan baru
              </button>
            )
          }
        />
      )}

      {/* Platform and payment filters */}
      <BottomSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter pesanan"
        footer={
          <button type="button" className="btn btn--primary btn--lg" onClick={() => setFilterOpen(false)}>
            Tampilkan {filteredOrders.length} pesanan
          </button>
        }
      >
        <section className="flex flex-col gap-2" aria-labelledby="flt-source">
          <h3 id="flt-source">Platform</h3>
          <div className="chip-wrap">
            <FilterChip
              active={sourceFilter === 'all'}
              label="Semua Platform"
              onClick={() => setOrderFilter('source', 'all')}
            />
            {ORDER_SOURCES.map((source) => (
              <FilterChip
                key={source.value}
                active={sourceFilter === source.value}
                label={source.label}
                onClick={() => setOrderFilter('source', source.value)}
              />
            ))}
          </div>
        </section>
        <section className="flex flex-col gap-2" aria-labelledby="flt-pay">
          <h3 id="flt-pay">Pembayaran</h3>
          <div className="chip-wrap">
            {PAYMENT_STATUS_OPTIONS.map((opt) => (
              <FilterChip
                key={opt.value}
                active={paymentFilter === opt.value}
                label={opt.label}
                onClick={() => setOrderFilter('payment', opt.value as PaymentStatus | 'all')}
              />
            ))}
          </div>
        </section>
      </BottomSheet>

      {/* Extra actions for one order */}
      <BottomSheet
        open={Boolean(actionOrder)}
        onClose={() => setActionOrder(null)}
        title={actionOrder ? `Pesanan ${actionOrder.orderNumber}` : 'Pesanan'}
      >
        {actionOrder && (
          <ul className="sheet-list">
            <li>
              <button
                type="button"
                className="sheet-list__item"
                onClick={() => {
                  const id = actionOrder.id;
                  setActionOrder(null);
                  openOrderDetail(id);
                }}
              >
                <OrdersIcon size={22} aria-hidden="true" />
                Lihat detail
              </button>
            </li>
            {canCancelFromList(actionOrder, isStaff) && (
              <li>
                <button
                  type="button"
                  className="sheet-list__item sheet-list__item--danger"
                  onClick={() => {
                    const ord = actionOrder;
                    setActionOrder(null);
                    setCancelModalOrder(ord);
                    setCancelReason('');
                    setCancelError('');
                  }}
                >
                  <TrashIcon size={22} aria-hidden="true" />
                  Batalkan pesanan
                </button>
              </li>
            )}
          </ul>
        )}
      </BottomSheet>

      {/* Cancel with a required reason */}
      <BottomSheet
        open={Boolean(cancelModalOrder)}
        onClose={closeCancel}
        busy={cancelling}
        title="Batalkan pesanan"
        footer={
          cancelModalOrder ? (
            <>
              <button type="button" className="btn btn--quiet" onClick={closeCancel} disabled={cancelling}>
                Kembali
              </button>
              <button
                type="button"
                className="btn btn--danger"
                onClick={handleConfirmCancel}
                disabled={cancelling || (cancelModalOrder.status === 'selesai' && isStaff)}
                aria-busy={cancelling}
              >
                {cancelling ? <SpinnerIcon size={18} className="spin" aria-hidden="true" /> : null}
                {cancelling ? 'Membatalkan…' : 'Batalkan pesanan'}
              </button>
            </>
          ) : null
        }
      >
        {cancelModalOrder && (
          <>
            <p className="sheet__desc">
              Batalkan <span className="mono">{cancelModalOrder.orderNumber}</span>? Pembatalan
              tercatat permanen di riwayat audit.
            </p>
            {cancelModalOrder.status === 'selesai' && isStaff && (
              <p className="notice">Hanya super admin yang dapat membatalkan pesanan selesai</p>
            )}
            <div className="field">
              <label htmlFor={reasonId} className="field__label">
                Alasan pembatalan (wajib)
              </label>
              <textarea
                id={reasonId}
                className="input"
                rows={3}
                value={cancelReason}
                onChange={(e) => {
                  setCancelReason(e.currentTarget.value);
                  setCancelError('');
                }}
                aria-invalid={Boolean(cancelError)}
                aria-describedby={`${reasonId}-err`}
                aria-required="true"
                disabled={cancelling}
              />
              <p id={`${reasonId}-err`} className="field__error" role={cancelError ? 'alert' : undefined}>
                {cancelError}
              </p>
            </div>
          </>
        )}
      </BottomSheet>
    </div>
  );
}
