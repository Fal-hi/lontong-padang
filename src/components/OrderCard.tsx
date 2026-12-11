import type { Order, OrderStatus } from '../types';
import { formatCurrency, formatTime } from '../utils';
import { MoreIcon, SpinnerIcon } from '../utils/icons';
import PlatformBadge from './PlatformBadge';
import StatusBadge from './StatusBadge';
import PaymentBadge from './PaymentBadge';
import { canCancelFromList } from './orderActions';

interface OrderCardProps {
  order: Order;
  onClick?: () => void;
  /** Opens the extra actions (cancel) for this order. Omitted when there are none. */
  onCancel?: (order: Order) => void;
  isStaff?: boolean;
  /** Moves the order one step forward: baru to diproses, diproses to selesai. */
  onAdvance?: (order: Order, next: OrderStatus) => void;
  advancing?: boolean;
}

const NEXT: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  baru: { status: 'diproses', label: 'Mulai proses' },
  diproses: { status: 'selesai', label: 'Tandai selesai' },
};

export default function OrderCard({
  order,
  onClick,
  onCancel,
  isStaff = false,
  onAdvance,
  advancing = false,
}: OrderCardProps) {
  const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);
  const next = NEXT[order.status];
  const showMore = Boolean(onCancel) && canCancelFromList(order, isStaff);

  return (
    <article className="order-card" data-testid="order-card" data-status={order.status}>
      <div className="order-card__head">
        <button
          type="button"
          className="order-card__open"
          onClick={onClick}
          data-testid="order-card-open"
        >
          <span className="order-card__no">{order.orderNumber}</span>
          <span className="order-card__who">{order.customerName ?? 'Pelanggan walk-in'}</span>
          <span className="order-card__meta">
            <span className="mono">{formatTime(order.orderDate)}</span>
            <span>{itemCount} item</span>
          </span>
        </button>
        <span className="order-card__total">{formatCurrency(order.total)}</span>
      </div>

      <div className="order-card__foot">
        <div className="order-card__tags">
          <StatusBadge status={order.status} />
          <PaymentBadge status={order.paymentStatus} />
          <PlatformBadge source={order.source} />
        </div>
        {showMore && onCancel ? (
          <button
            type="button"
            className="icon-btn"
            aria-label={`Aksi lain untuk ${order.orderNumber}`}
            aria-haspopup="dialog"
            onClick={() => onCancel(order)}
          >
            <MoreIcon size={22} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {next && onAdvance ? (
        <div className="order-card__actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => onAdvance(order, next.status)}
            disabled={advancing}
            aria-busy={advancing}
          >
            {advancing ? <SpinnerIcon size={18} className="spin" aria-hidden="true" /> : null}
            {advancing ? 'Menyimpan…' : next.label}
          </button>
        </div>
      ) : null}
    </article>
  );
}
