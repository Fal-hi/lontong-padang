import { useId, useMemo, useState } from "react";
import type {
  AuditLog,
  MenuProduct,
  OrderItem,
  OrderSource,
  OrderStatus,
  PaymentStatus,
} from "../../types";
import { useOrderStore } from "../../stores/orderStore";
import { useNavStore } from "../../stores/navStore";
import { useMenuStore } from "../../stores/menuStore";
import { useAuthStore } from "../../stores/authStore";
import {
  formatCurrency,
  formatDateTime,
  formatTime,
  generateId,
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from "../../utils";
import { ORDER_SOURCES } from "../../constants";
import { notify } from "../../stores/notificationStore";
import { sound } from "../../utils/sound";
import PlatformBadge from "../../components/PlatformBadge";
import StatusBadge from "../../components/StatusBadge";
import { canCancelFromList } from "../../components/orderActions";
import TaskBar from "../../components/ui/TaskBar";
import BottomSheet from "../../components/ui/BottomSheet";
import Stepper from "../../components/ui/Stepper";
import AddonSheet, { type AddonOption } from "./AddonSheet";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  CreditCardIcon,
  HistoryIcon,
  LockIcon,
  NotFoundIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SpinnerIcon,
  StatusCookingIcon,
  TrashIcon,
  WalletIcon,
  XCircleIcon,
  ArrowLeftIcon,
} from "../../utils/icons";

type Tone = "accent" | "plain";

const ACTION_META: Record<
  AuditLog["actionType"],
  { icon: string; label: string; tone: Tone }
> = {
  ORDER_CREATED: { icon: "plus", label: "Pesanan dibuat", tone: "accent" },
  ORDER_STATUS_CHANGED: { icon: "clock", label: "Status berubah", tone: "plain" },
  ORDER_COMPLETED: { icon: "check", label: "Pesanan diselesaikan", tone: "accent" },
  ORDER_CANCELLED: { icon: "x", label: "Pesanan dibatalkan", tone: "plain" },
  ORDER_CORRECTED: { icon: "pencil", label: "Pesanan dikoreksi", tone: "plain" },
  PAYMENT_UPDATED: { icon: "card", label: "Pembayaran diubah", tone: "accent" },
  DAY_CLOSED: { icon: "lock", label: "Hari ditutup", tone: "plain" },
  DAY_REOPENED: { icon: "rotate", label: "Hari dibuka kembali", tone: "plain" },
};

const ACTION_ICON: Record<
  string,
  React.ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" }>
> = {
  plus: PlusIcon,
  clock: ClockIcon,
  check: CheckCircleIcon,
  x: XCircleIcon,
  pencil: PencilIcon,
  card: CreditCardIcon,
  lock: LockIcon,
  rotate: RotateCcwIcon,
};

/** Audit values are stored raw ("belum_dibayar"); show them as the app words them. */
function valueLabel(v: unknown): string {
  const s = String(v);
  if (s === "baru" || s === "diproses" || s === "selesai" || s === "dibatalkan") {
    return getOrderStatusLabel(s as OrderStatus);
  }
  if (s === "dibayar" || s === "belum_dibayar") {
    return getPaymentStatusLabel(s as PaymentStatus);
  }
  return s;
}

interface CorrectionAddon {
  name: string;
  price: number;
  quantity: number;
}

interface CorrectionItem {
  /** Stable row key: the original OrderItem id, or a fresh id for a line added here. */
  lineId: string;
  menuId: string;
  quantity: number;
  /** addon id to its line entry; existing add-ons keep the price they were sold at */
  addons: Record<string, CorrectionAddon>;
  note: string;
}

function findProduct(products: MenuProduct[], id: string) {
  return products.find((p) => p.id === id);
}

function addonsTotal(item: CorrectionItem) {
  return Object.values(item.addons).reduce((s, a) => s + a.price * a.quantity, 0);
}

export default function OrderDetailPage() {
  const orderId = useNavStore((s) => s.orderDetailId);
  const closeOrderDetail = useNavStore((s) => s.closeOrderDetail);
  const order = useOrderStore((s) => s.orders.find((o) => o.id === orderId));
  const auditLogs = useOrderStore((s) => s.auditLogs);
  const closedDays = useOrderStore((s) => s.closedDays);
  const changeStatus = useOrderStore((s) => s.changeStatus);
  const togglePayment = useOrderStore((s) => s.togglePayment);
  const correctOrder = useOrderStore((s) => s.correctOrder);
  const products = useMenuStore((s) => s.products);
  const masterAddons = useMenuStore((s) => s.addons);
  const user = useAuthStore((s) => s.user);
  const uid = useId();

  const [voidOpen, setVoidOpen] = useState(false);
  const [paymentReasonOpen, setPaymentReasonOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState<(() => void | Promise<void>) | null>(null);

  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionItems, setCorrectionItems] = useState<CorrectionItem[]>([]);
  const [correctionSource, setCorrectionSource] = useState<OrderSource>("grab");
  const [correctionExt, setCorrectionExt] = useState("");
  const [correctionCustomer, setCorrectionCustomer] = useState("");
  const [correctionPayment, setCorrectionPayment] =
    useState<PaymentStatus>("dibayar");
  const [correctionNotes, setCorrectionNotes] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionError, setCorrectionError] = useState("");
  const [correctionAddonLine, setCorrectionAddonLine] = useState<number | null>(null);

  const isOwner = user?.role === "owner" || user?.role === "super_admin";
  const isStaff = user?.role === "staff";

  const orderLogs = useMemo(
    () =>
      auditLogs
        .filter((log) => log.orderId === orderId)
        .sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        ),
    [auditLogs, orderId],
  );

  // Prices the order was sold at. The correct_order RPC keeps these for any menu
  // or add-on already on the order and charges the master price only for new ones;
  // the sheet and the local state mirror that rule so they show what the server saves.
  const soldPrices = useMemo(() => {
    const menu = new Map<string, number>();
    const addon = new Map<string, number>();
    for (const item of order?.items ?? []) {
      menu.set(item.menuId, item.unitPrice);
      for (const a of item.addons) addon.set(a.id, a.price);
    }
    return { menu, addon };
  }, [order]);

  const unitPriceFor = (product: MenuProduct) => soldPrices.menu.get(product.id) ?? product.price;

  const correctionTotals = useMemo(() => {
    let subtotal = 0;
    let extras = 0;
    for (const item of correctionItems) {
      const product = findProduct(products, item.menuId);
      if (!product) continue;
      subtotal += (soldPrices.menu.get(product.id) ?? product.price) * item.quantity;
      extras += addonsTotal(item);
    }
    return { subtotal, addonsTotal: extras, total: subtotal + extras };
  }, [correctionItems, products, soldPrices]);

  if (!order) {
    return (
      <div>
        <TaskBar title="Detail pesanan" backLabel="Kembali" onBack={closeOrderDetail} />
        <div className="screen">
          <div className="empty">
            <NotFoundIcon size={28} className="empty__icon" aria-hidden="true" />
            <p className="empty__title">Pesanan tidak ditemukan</p>
            <button type="button" className="btn btn--secondary whitespace-nowrap" onClick={closeOrderDetail}>
              Kembali ke daftar pesanan
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isClosed = closedDays.includes(order.dayKey);
  const isFinal = order.status === "selesai" || order.status === "dibatalkan";
  const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);

  const handleStatusChange = async (status: OrderStatus) => {
    setActionError("");
    const res = await changeStatus(order.id, status);
    if (!res.ok) {
      setActionError(res.error ?? "Gagal mengubah status pesanan");
      notify.error(res.error ?? "Gagal mengubah status pesanan", "Gagal");
      return;
    }
    if (status === "diproses") {
      sound.notification();
      notify.info(
        `Pesanan #${order.orderNumber} mulai diproses di dapur.`,
        "Pesanan Diproses",
      );
    } else if (status === "selesai") {
      sound.success();
      notify.success(
        `Pesanan #${order.orderNumber} telah selesai!`,
        "Pesanan Selesai",
      );
    }
  };

  const handleVoid = async () => {
    if (!reason.trim()) {
      setReasonError("Alasan pembatalan wajib diisi");
      return;
    }
    setSubmitting(true);
    setActionError("");
    // The reason lives in the sheet, so a failed cancel is retried from there.
    setRetry(null);
    const res = await changeStatus(order.id, "dibatalkan", reason);
    if (!res.ok) {
      setReasonError(res.error ?? "Gagal membatalkan");
      setActionError(res.error ?? "Gagal membatalkan pesanan");
      notify.error(
        res.error ?? "Gagal membatalkan pesanan",
        "Pembatalan Gagal",
      );
      setSubmitting(false);
      return;
    }
    notify.danger(
      `Pesanan #${order.orderNumber} telah dibatalkan.`,
      "Pesanan Dibatalkan",
    );
    setVoidOpen(false);
    setReason("");
    setReasonError("");
    setSubmitting(false);
  };

  const handlePaymentToggle = async () => {
    setActionError("");
    if (isClosed) {
      setPaymentReasonOpen(true);
      return;
    }
    const nextLabel =
      order.paymentStatus === "dibayar" ? "Belum Dibayar" : "Dibayar";
    const res = togglePayment(order.id);
    if (!res.ok) {
      setActionError(res.error ?? "Gagal mengubah pembayaran");
      notify.error(res.error ?? "Gagal mengubah status pembayaran", "Gagal");
      return;
    }
    notify.success(
      `Status pembayaran #${order.orderNumber} diubah ke ${nextLabel}.`,
      "Pembayaran Diperbarui",
    );
  };

  const handlePaymentReason = async () => {
    if (!reason.trim()) {
      setReasonError("Alasan wajib diisi");
      return;
    }
    setSubmitting(true);
    const nextLabel =
      order.paymentStatus === "dibayar" ? "Belum Dibayar" : "Dibayar";
    const res = togglePayment(order.id, reason);
    if (!res.ok) {
      setReasonError(res.error ?? "Gagal mengubah pembayaran");
      notify.error(res.error ?? "Gagal mengubah status pembayaran", "Gagal");
      setSubmitting(false);
      return;
    }
    notify.success(
      `Status pembayaran #${order.orderNumber} diubah ke ${nextLabel}.`,
      "Pembayaran Diperbarui",
    );
    setPaymentReasonOpen(false);
    setReason("");
    setReasonError("");
    setSubmitting(false);
  };

  /** Runs an inline action with a busy state, and remembers it so the error can offer a retry. */
  const attempt = async (run: () => void | Promise<void>) => {
    setRetry(() => run);
    setPending(true);
    try {
      await run();
    } finally {
      setPending(false);
    }
  };

  const openCorrection = () => {
    setCorrectionItems(
      order.items.map((i) => ({
        lineId: i.id || generateId(),
        menuId: i.menuId,
        quantity: i.quantity,
        addons: Object.fromEntries(
          i.addons.map((a) => [a.id, { name: a.name, price: a.price, quantity: a.quantity }]),
        ),
        note: i.note ?? "",
      })),
    );
    setCorrectionSource(order.source);
    setCorrectionExt(order.externalOrderNumber ?? "");
    setCorrectionCustomer(order.customerName ?? "");
    setCorrectionPayment(order.paymentStatus);
    setCorrectionNotes(order.notes ?? "");
    setCorrectionReason("");
    setCorrectionError("");
    setCorrectionOpen(true);
  };

  const saveCorrection = () => {
    if (!correctionReason.trim()) {
      setCorrectionError("Alasan koreksi wajib diisi");
      return;
    }
    const items: OrderItem[] = correctionItems
      .map((item) => {
        const product = findProduct(products, item.menuId);
        if (!product) return null;
        const addons = Object.entries(item.addons)
          .filter(([, a]) => a.quantity > 0)
          .map(([id, a]) => ({ id, name: a.name, price: a.price, quantity: a.quantity }));
        const unitPrice = unitPriceFor(product);
        return {
          id: generateId(),
          menuId: product.id,
          menuName: product.name,
          quantity: item.quantity,
          unitPrice,
          addons,
          note: item.note.trim() || undefined,
          subtotal: unitPrice * item.quantity + addonsTotal(item),
        };
      })
      .filter((i): i is NonNullable<typeof i> => Boolean(i));

    if (items.length === 0) {
      setCorrectionError("Minimal 1 item");
      return;
    }

    const res = correctOrder(
      order.id,
      {
        source: correctionSource,
        externalOrderNumber: correctionExt,
        customerName: correctionCustomer,
        items,
        notes: correctionNotes,
        paymentStatus: correctionPayment,
      },
      correctionReason,
    );
    if (!res.ok) {
      setCorrectionError(res.error ?? "Gagal menyimpan koreksi");
      notify.error(
        res.error ?? "Gagal menyimpan koreksi pesanan",
        "Koreksi Gagal",
      );
      return;
    }
    sound.success();
    notify.success(
      `Perubahan pesanan #${order.orderNumber} berhasil disimpan.`,
      "Pesanan Dikoreksi",
    );
    setCorrectionOpen(false);
  };

  const updateCorrectionItem = (index: number, patch: Partial<CorrectionItem>) => {
    setCorrectionItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      return next;
    });
  };

  const correctionAddonOptions = (item: CorrectionItem): AddonOption[] => {
    const product = findProduct(products, item.menuId);
    const seen = new Set<string>();
    const out: AddonOption[] = [];
    for (const [id, a] of Object.entries(item.addons)) {
      seen.add(id);
      out.push({ id, name: a.name, price: a.price });
    }
    for (const id of product?.addonIds ?? []) {
      const a = masterAddons.find((m) => m.id === id && m.active);
      if (a && !seen.has(a.id)) out.push({ id: a.id, name: a.name, price: soldPrices.addon.get(a.id) ?? a.price });
    }
    return out;
  };

  const primary =
    order.status === "baru"
      ? { label: "Mulai proses", run: () => handleStatusChange("diproses") }
      : order.status === "diproses"
        ? { label: "Tandai selesai", run: () => handleStatusChange("selesai") }
        : order.status === "selesai" && order.paymentStatus === "belum_dibayar"
          ? { label: "Tandai dibayar", run: handlePaymentToggle }
          : null;

  const canCancel = canCancelFromList(order, isStaff);
  const canCorrect = isOwner && isFinal;
  const canMarkUnpaid = order.status === "selesai" && order.paymentStatus === "dibayar";

  const stamp =
    order.status === "dibatalkan"
      ? { cls: "stamp--void", label: "Dibatalkan" }
      : order.paymentStatus === "dibayar"
        ? { cls: "stamp--paid", label: "Dibayar" }
        : { cls: "stamp--unpaid", label: "Belum dibayar" };

  const correctionLine =
    correctionAddonLine !== null ? correctionItems[correctionAddonLine] : undefined;

  return (
    <div>
      <TaskBar title="Detail pesanan" backLabel="Kembali" onBack={closeOrderDetail} />

      <div className="screen">
        {isClosed && (
          <p className="notice">
            <LockIcon size={18} aria-hidden="true" />
            <span>
              Hari ini sudah ditutup ({order.dayKey}). Perubahan memerlukan alasan dan akan
              tercatat di audit.
            </span>
          </p>
        )}

        {order.status === "diproses" && (
          <p className="status-line">
            <StatusCookingIcon size={20} aria-hidden="true" />
            <span>
              <strong className="font-medium text-ink">Sedang diproses di dapur.</strong> Makanan
              sedang disiapkan. Tekan <strong className="font-bold text-accent">Tandai selesai</strong> jika pesanan sudah siap disajikan.
            </span>
          </p>
        )}
        {order.status === "selesai" && order.paymentStatus === "belum_dibayar" && (
          <p className="status-line">
            <WalletIcon size={20} aria-hidden="true" />
            <span>
              <strong className="font-medium text-ink">Selesai, belum dibayar.</strong> Tagihan{" "}
              {formatCurrency(order.total)} belum dibayar. Terima pembayaran lalu tekan Tandai
              dibayar.
            </span>
          </p>
        )}

        <article className="ticket" aria-labelledby={`${uid}-no`} data-status={order.status}>
          <div className="ticket__part">
            <div className="ticket__head">
              <h2 id={`${uid}-no`} className="ticket__no">
                {order.orderNumber}
              </h2>
              <StatusBadge status={order.status} />
            </div>
            <dl className="ticket__meta">
              <dt>Dicatat</dt>
              <dd className="num">{formatDateTime(order.createdAt)}</dd>
              {order.completedAt && (
                <>
                  <dt>Selesai</dt>
                  <dd className="num">{formatDateTime(order.completedAt)}</dd>
                </>
              )}
              {order.externalOrderNumber && (
                <>
                  <dt>Ref eksternal</dt>
                  <dd className="mono">{order.externalOrderNumber}</dd>
                </>
              )}
              {order.customerName && (
                <>
                  <dt>Pelanggan</dt>
                  <dd>{order.customerName}</dd>
                </>
              )}
              <dt>Sumber</dt>
              <dd>
                <PlatformBadge source={order.source} />
              </dd>
            </dl>
          </div>

          <div className="ticket__part">
            <h3 className="text-sm font-medium text-ink-2">Item ({itemCount})</h3>
            <ul className="ticket__items">
              {order.items.map((item) => (
                <li key={item.id} className="ticket__item">
                  <span className="ticket__qty">{item.quantity}×</span>
                  <span className="font-medium">{item.menuName}</span>
                  <span className="num">{formatCurrency(item.quantity * item.unitPrice)}</span>
                  {(item.addons.length > 0 || item.note) && (
                    <span className="ticket__sub">
                      {item.addons.map((a) => (
                        <span key={a.id} className="ticket__addon">
                          <span>
                            + {a.name} ×{a.quantity}
                          </span>
                          <span>{formatCurrency(a.price * a.quantity)}</span>
                        </span>
                      ))}
                      {item.note && <span>Catatan: {item.note}</span>}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {order.notes && (
              <dl className="ticket__meta">
                <dt>Catatan pesanan</dt>
                <dd>{order.notes}</dd>
              </dl>
            )}
          </div>

          <div className="ticket__part ticket__stub">
            <dl className="totals">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(order.subtotal)}</dd>
                {order.addonsTotal > 0 && (
                  <>
                    <dt>Add-on</dt>
                    <dd>{formatCurrency(order.addonsTotal)}</dd>
                  </>
                )}
                <dt className="totals__grand">Total</dt>
                <dd className="totals__grand">{formatCurrency(order.total)}</dd>
            </dl>
            <p className={`stamp ${stamp.cls}`} key={stamp.label}>
              {order.paymentStatus === "dibayar" && order.status !== "dibatalkan" ? (
                <CheckIcon size={16} aria-hidden="true" />
              ) : null}
              {stamp.label}
            </p>
          </div>
        </article>

        {actionError && (
          <div className="alert" role="alert">
            <p className="alert__title">
              <AlertCircleIcon size={18} aria-hidden="true" />
              Belum tersimpan
            </p>
            <p>{actionError}</p>
            {retry && (
              <button
                type="button"
                className="btn btn--secondary"
                disabled={pending}
                onClick={() => attempt(retry)}
              >
                Coba lagi
              </button>
            )}
          </div>
        )}

        {(canCancel || canCorrect || canMarkUnpaid || (order.status === "selesai" && isStaff)) && (
          <section className="more-actions" aria-labelledby={`${uid}-more`}>
            <h2 id={`${uid}-more`} className="section-title">
              Tindakan lain
            </h2>
            {canMarkUnpaid && (
              <button
                type="button"
                className="btn btn--quiet btn--block"
                onClick={() => attempt(handlePaymentToggle)}
                disabled={pending}
              >
                <WalletIcon size={20} aria-hidden="true" />
                Tandai belum dibayar
              </button>
            )}
            {canCorrect && (
              <button
                type="button"
                className="btn btn--quiet btn--block"
                onClick={openCorrection}
                aria-haspopup="dialog"
              >
                <PencilIcon size={20} aria-hidden="true" />
                Koreksi pesanan
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                className="btn btn--quiet-danger btn--block"
                onClick={() => setVoidOpen(true)}
                aria-haspopup="dialog"
                data-testid="cancel-order"
              >
                <TrashIcon size={20} aria-hidden="true" />
                Batalkan pesanan
              </button>
            )}
            {order.status === "selesai" && isStaff && (
              <p className="text-sm text-ink-2">
                Hanya super admin yang dapat membatalkan pesanan selesai
              </p>
            )}
          </section>
        )}

        <section className="flex flex-col gap-2" aria-labelledby={`${uid}-audit`}>
          <h2 id={`${uid}-audit`} className="section-title flex items-center gap-2">
            <HistoryIcon size={20} aria-hidden="true" />
            Riwayat audit
          </h2>
          {orderLogs.length === 0 ? (
            <p className="text-sm text-ink-2">Belum ada aktivitas tercatat.</p>
          ) : (
            <ol className="timeline">
              {orderLogs.map((log) => {
                const meta = ACTION_META[log.actionType];
                const Icon = ACTION_ICON[meta.icon] ?? ClockIcon;
                const totalChange =
                  log.actionType === "ORDER_CORRECTED" &&
                  typeof log.oldValue === "object" &&
                  log.oldValue !== null &&
                  "total" in log.oldValue &&
                  typeof log.newValue === "object" &&
                  log.newValue !== null &&
                  "total" in log.newValue;
                return (
                  <li key={log.id} className="timeline__item">
                    <span className="timeline__icon" data-tone={meta.tone}>
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <div className="timeline__body">
                      <p className="timeline__title">
                        {meta.label}
                        <time className="timeline__time" dateTime={log.timestamp}>
                          {formatTime(log.timestamp)}
                        </time>
                      </p>
                      <p>oleh {log.userName}</p>
                      {log.reason && <p>Alasan: {log.reason}</p>}
                      {(log.actionType === "ORDER_STATUS_CHANGED" ||
                        log.actionType === "PAYMENT_UPDATED") && (
                        <p>
                          {valueLabel(log.oldValue)} ke {valueLabel(log.newValue)}
                        </p>
                      )}
                      {totalChange && (
                        <p className="num">
                          Total{" "}
                          {formatCurrency(Number((log.oldValue as { total: number }).total))} ke{" "}
                          {formatCurrency(Number((log.newValue as { total: number }).total))}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {/* Paid and done: the next job is the next order, so the thumb lands on the way back to the list. */}
      {order.status === "selesai" && order.paymentStatus === "dibayar" && (
        <div className="action-bar">
          <button
            type="button"
            className="btn btn--primary btn--lg btn--block"
            onClick={closeOrderDetail}
            data-testid="back-to-orders"
          >
            <ArrowLeftIcon size={20} aria-hidden="true" />
            Kembali ke daftar pesanan
          </button>
        </div>
      )}

      {primary && (
        <div className="action-bar">
          <button
            type="button"
            className="btn btn--primary btn--lg btn--block"
            onClick={() => attempt(primary.run)}
            disabled={pending}
            aria-busy={pending}
            data-testid="primary-action"
          >
            {pending ? <SpinnerIcon size={20} className="spin" aria-hidden="true" /> : null}
            {pending ? "Menyimpan…" : primary.label}
          </button>
        </div>
      )}

      {/* Cancel, with a required reason */}
      <BottomSheet
        open={voidOpen}
        onClose={() => setVoidOpen(false)}
        busy={submitting}
        title="Batalkan pesanan"
        testId="void-sheet"
        footer={
          <>
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => setVoidOpen(false)}
              disabled={submitting}
            >
              Kembali
            </button>
            <button
              type="button"
              className="btn btn--danger"
              disabled={submitting || (order.status === "selesai" && isStaff)}
              onClick={handleVoid}
              aria-busy={submitting}
            >
              {submitting ? <SpinnerIcon size={18} className="spin" aria-hidden="true" /> : null}
              {submitting ? "Membatalkan…" : "Batalkan pesanan"}
            </button>
          </>
        }
      >
        <p className="sheet__desc">
          Batalkan <span className="mono">{order.orderNumber}</span>? Pembatalan tercatat permanen
          di riwayat audit dan tidak dapat dihapus.
        </p>
        {order.status === "selesai" && isStaff && (
          <p className="notice">Hanya super admin yang dapat membatalkan pesanan selesai</p>
        )}
        <div className="field">
          <label htmlFor={`${uid}-void`} className="field__label">
            Alasan pembatalan (wajib)
          </label>
          <textarea
            id={`${uid}-void`}
            className="input"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setReasonError("");
            }}
            aria-required="true"
            aria-invalid={Boolean(reasonError)}
            aria-describedby={`${uid}-void-err`}
            disabled={submitting || (order.status === "selesai" && isStaff)}
          />
          <p id={`${uid}-void-err`} className="field__error" role={reasonError ? "alert" : undefined}>
            {reasonError}
          </p>
        </div>
      </BottomSheet>

      {/* Payment on a closed day, with a required reason */}
      <BottomSheet
        open={paymentReasonOpen}
        onClose={() => setPaymentReasonOpen(false)}
        busy={submitting}
        title="Ubah status pembayaran"
        footer={
          <>
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => setPaymentReasonOpen(false)}
              disabled={submitting}
            >
              Kembali
            </button>
            <button
              type="button"
              className="btn btn--primary"
              disabled={submitting}
              onClick={handlePaymentReason}
              aria-busy={submitting}
            >
              Simpan
            </button>
          </>
        }
      >
        <p className="sheet__desc">Hari sudah ditutup. Perubahan pembayaran memerlukan alasan.</p>
        <div className="field">
          <label htmlFor={`${uid}-payr`} className="field__label">
            Alasan perubahan (wajib)
          </label>
          <textarea
            id={`${uid}-payr`}
            className="input"
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setReasonError("");
            }}
            aria-required="true"
            aria-invalid={Boolean(reasonError)}
            aria-describedby={`${uid}-payr-err`}
          />
          <p id={`${uid}-payr-err`} className="field__error" role={reasonError ? "alert" : undefined}>
            {reasonError}
          </p>
        </div>
      </BottomSheet>

      {/* Correction (owner, final orders) */}
      <BottomSheet
        open={correctionOpen}
        onClose={() => setCorrectionOpen(false)}
        title="Koreksi pesanan"
        size="tall"
        footer={
          <button type="button" className="btn btn--primary btn--lg" onClick={saveCorrection}>
            Simpan koreksi
          </button>
        }
      >
        <p className="sheet__desc text-sm">
          Koreksi tercatat permanen di audit (nilai lama dan baru) beserta alasan. Nomor pesanan
          &amp; waktu pencatatan tidak dapat diubah.
        </p>

        <fieldset className="keys">
          <legend>Sumber</legend>
          {ORDER_SOURCES.map((source) => {
            const id = `${uid}-csrc-${source.value}`;
            return (
              <span key={source.value}>
                <input
                  id={id}
                  type="radio"
                  name={`${uid}-csource`}
                  value={source.value}
                  checked={correctionSource === source.value}
                  onChange={() => setCorrectionSource(source.value)}
                />
                <label htmlFor={id}>
                  <CheckIcon size={16} className="keys__check" aria-hidden="true" />
                  {source.label}
                </label>
              </span>
            );
          })}
        </fieldset>

        <div className="field">
          <label htmlFor={`${uid}-cext`} className="field__label">
            Ref eksternal
          </label>
          <input
            id={`${uid}-cext`}
            type="text"
            className="input"
            autoComplete="off"
            value={correctionExt}
            onChange={(e) => setCorrectionExt(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor={`${uid}-ccust`} className="field__label">
            Nama pelanggan
          </label>
          <input
            id={`${uid}-ccust`}
            type="text"
            className="input"
            autoComplete="off"
            value={correctionCustomer}
            onChange={(e) => setCorrectionCustomer(e.target.value)}
          />
        </div>

        <section className="flex flex-col gap-2" aria-labelledby={`${uid}-citems`}>
          <h3 id={`${uid}-citems`} className="field__label">
            Item ({correctionItems.reduce((s, i) => s + i.quantity, 0)})
          </h3>
          {correctionItems.length > 0 && (
            <ul className="cart__lines">
              {correctionItems.map((item, index) => {
                const product = findProduct(products, item.menuId);
                if (!product) return null;
                const subtotal = item.quantity * unitPriceFor(product) + addonsTotal(item);
                const options = correctionAddonOptions(item);
                const extras = Object.entries(item.addons).filter(([, a]) => a.quantity > 0);
                const extrasCount = extras.reduce((s, [, a]) => s + a.quantity, 0);
                return (
                  <li key={item.lineId} className="line">
                    <div className="line__head">
                      <span className="line__name">{product.name}</span>
                      <span className="line__total">{formatCurrency(subtotal)}</span>
                    </div>
                    {extras.length > 0 && (
                      <p className="line__meta">
                        {extras.map(([id, a]) => (
                          <span key={id} className="block">
                            + {a.name} ×{a.quantity}
                          </span>
                        ))}
                      </p>
                    )}
                    <div className="line__controls">
                      <Stepper
                        value={item.quantity}
                        label={product.name}
                        onChange={(n) => updateCorrectionItem(index, { quantity: Math.max(1, n) })}
                      />
                      {options.length > 0 && (
                        <button
                          type="button"
                          className="btn btn--quiet"
                          aria-haspopup="dialog"
                          onClick={() => setCorrectionAddonLine(index)}
                        >
                          Add-on{extrasCount > 0 ? ` (${extrasCount})` : ""}
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        aria-label={`Hapus ${product.name}`}
                        onClick={() =>
                          setCorrectionItems((prev) => prev.filter((_, i) => i !== index))
                        }
                      >
                        <TrashIcon size={20} aria-hidden="true" />
                      </button>
                    </div>
                    <label htmlFor={`${uid}-cnote-${index}`} className="visually-hidden">
                      Catatan untuk {product.name}
                    </label>
                    <input
                      id={`${uid}-cnote-${index}`}
                      type="text"
                      className="input"
                      autoComplete="off"
                      value={item.note}
                      onChange={(e) => updateCorrectionItem(index, { note: e.target.value })}
                      placeholder="Catatan item"
                    />
                  </li>
                );
              })}
            </ul>
          )}
          {correctionItems.length === 0 && (
            <p className="text-sm text-ink-2">Tidak ada item. Tambahkan setidaknya 1 item.</p>
          )}
          <div className="field">
            <label htmlFor={`${uid}-cadd`} className="field__label">
              Tambah item
            </label>
            <select
              id={`${uid}-cadd`}
              className="input"
              onChange={(e) => {
                const pId = e.target.value;
                if (!pId) return;
                const idx = correctionItems.findIndex((i) => i.menuId === pId);
                if (idx >= 0) {
                  updateCorrectionItem(idx, { quantity: correctionItems[idx].quantity + 1 });
                } else {
                  setCorrectionItems((prev) => [
                    ...prev,
                    { lineId: generateId(), menuId: pId, quantity: 1, addons: {}, note: "" },
                  ]);
                }
                e.target.value = "";
              }}
              defaultValue=""
            >
              <option value="" disabled>
                Pilih menu (Lontong / Tambahan / Minuman)
              </option>
              {products
                .filter((p) => p.active)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatCurrency(p.price)}) [{p.category}]
                  </option>
                ))}
            </select>
          </div>
        </section>

        <div className="field">
          <label htmlFor={`${uid}-cnotes`} className="field__label">
            Catatan pesanan
          </label>
          <textarea
            id={`${uid}-cnotes`}
            rows={2}
            className="input"
            value={correctionNotes}
            onChange={(e) => setCorrectionNotes(e.target.value)}
          />
        </div>

        <fieldset className="keys">
          <legend>Pembayaran</legend>
          {(["dibayar", "belum_dibayar"] as const).map((status) => {
            const id = `${uid}-cpay-${status}`;
            return (
              <span key={status}>
                <input
                  id={id}
                  type="radio"
                  name={`${uid}-cpayment`}
                  value={status}
                  checked={correctionPayment === status}
                  onChange={() => setCorrectionPayment(status)}
                />
                <label htmlFor={id}>
                  <CheckIcon size={16} className="keys__check" aria-hidden="true" />
                  {status === "dibayar" ? "Dibayar" : "Belum dibayar"}
                </label>
              </span>
            );
          })}
        </fieldset>

        <dl className="totals">
          <dt>Subtotal</dt>
          <dd>{formatCurrency(correctionTotals.subtotal)}</dd>
          {correctionTotals.addonsTotal > 0 && (
            <>
              <dt>Add-on</dt>
              <dd>{formatCurrency(correctionTotals.addonsTotal)}</dd>
            </>
          )}
          <dt className="totals__grand">Total koreksi</dt>
          <dd className="totals__grand">{formatCurrency(correctionTotals.total)}</dd>
        </dl>

        <div className="field">
          <label htmlFor={`${uid}-creason`} className="field__label">
            Alasan koreksi (wajib)
          </label>
          <textarea
            id={`${uid}-creason`}
            className="input"
            rows={3}
            placeholder="Jelaskan alasan koreksi"
            value={correctionReason}
            onChange={(e) => {
              setCorrectionReason(e.target.value);
              setCorrectionError("");
            }}
            aria-required="true"
            aria-invalid={Boolean(correctionError)}
            aria-describedby={`${uid}-creason-err`}
          />
          <p
            id={`${uid}-creason-err`}
            className="field__error"
            role={correctionError ? "alert" : undefined}
          >
            {correctionError}
          </p>
        </div>
      </BottomSheet>

      {correctionLine && correctionAddonLine !== null && (
        <AddonSheet
          open
          onClose={() => setCorrectionAddonLine(null)}
          productName={findProduct(products, correctionLine.menuId)?.name ?? ""}
          options={correctionAddonOptions(correctionLine)}
          value={Object.fromEntries(
            Object.entries(correctionLine.addons).map(([id, a]) => [id, a.quantity]),
          )}
          onChange={(id, qty) => {
            const option = correctionAddonOptions(correctionLine).find((o) => o.id === id);
            if (!option) return;
            const existing = correctionLine.addons[id];
            updateCorrectionItem(correctionAddonLine, {
              addons: {
                ...correctionLine.addons,
                [id]: {
                  name: existing?.name ?? option.name,
                  price: existing?.price ?? option.price,
                  quantity: qty,
                },
              },
            });
          }}
        />
      )}
    </div>
  );
}
