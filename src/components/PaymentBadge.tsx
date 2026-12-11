import type { PaymentStatus } from '../types';
import { BadgeCheckIcon, WalletIcon } from '../utils/icons';

interface PaymentBadgeProps {
  status: PaymentStatus;
  size?: 'sm' | 'md';
}

/** Paid reads quietly; unpaid is the darkest mark on the card, because it is money still to collect. */
export default function PaymentBadge({ status }: PaymentBadgeProps) {
  const paid = status === 'dibayar';
  return paid ? (
    <span className="tag tag--paid">
      <BadgeCheckIcon size={16} aria-hidden="true" />
      Dibayar
    </span>
  ) : (
    <span className="tag tag--unpaid">
      <WalletIcon size={16} aria-hidden="true" />
      Belum dibayar
    </span>
  );
}
