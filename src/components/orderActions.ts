import type { Order } from '../types';

/**
 * Whether the screens offer a cancel button for this order. Mirrors the rule the
 * store and the cancel_order RPC already enforce: nothing to cancel once cancelled,
 * and staff never cancel a completed order, so the button is not shown to them.
 */
export function canCancelFromList(order: Order, isStaff: boolean): boolean {
  if (order.status === 'dibatalkan') return false;
  if (order.status === 'selesai' && isStaff) return false;
  return true;
}

// The header's "Cari pesanan" key asks the order list, which may not be mounted yet, to focus its search once.
let searchFocusRequested = false;
export const requestOrderSearchFocus = () => {
  searchFocusRequested = true;
};
export const takeOrderSearchFocus = () => {
  const requested = searchFocusRequested;
  searchFocusRequested = false;
  return requested;
};
