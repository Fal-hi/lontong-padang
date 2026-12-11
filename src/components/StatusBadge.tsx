import type { OrderStatus } from '../types';
import { getOrderStatusLabel } from '../utils';
import {
  StatusCookingIcon,
  StatusDoneIcon,
  StatusNewIcon,
  StatusVoidIcon,
} from '../utils/icons';

const META: Record<OrderStatus, { cls: string; Icon: typeof StatusNewIcon }> = {
  baru: { cls: 'tag--new', Icon: StatusNewIcon },
  diproses: { cls: 'tag--progress', Icon: StatusCookingIcon },
  selesai: { cls: 'tag--done', Icon: StatusDoneIcon },
  dibatalkan: { cls: 'tag--void', Icon: StatusVoidIcon },
};

interface StatusBadgeProps {
  status: OrderStatus;
  size?: 'sm' | 'md';
}

/** Order status as icon and word, never colour alone. */
export default function StatusBadge({ status }: StatusBadgeProps) {
  const { cls, Icon } = META[status] ?? META.baru;
  return (
    <span className={`tag ${cls}`}>
      <Icon size={16} aria-hidden="true" />
      {getOrderStatusLabel(status)}
    </span>
  );
}
