import type { OrderSource } from '../types';
import { getOrderSourceLabel } from '../constants';

interface PlatformBadgeProps {
  source: OrderSource;
  /** Kept for existing callers; the chip is text only, so the label always shows. */
  showLabel?: boolean;
  iconSize?: number;
}

/** Where the order came from, as a plain text chip: no third-party logos or brand colours. */
export default function PlatformBadge({ source }: PlatformBadgeProps) {
  return <span className="tag tag--source">{getOrderSourceLabel(source)}</span>;
}
