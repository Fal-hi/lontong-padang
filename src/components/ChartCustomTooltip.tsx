import type { TooltipContentProps } from 'recharts';
import { formatCurrency } from '../utils';

export type ChartCustomTooltipProps = Partial<TooltipContentProps> & {
  valueFormatter?: (value: number) => string;
  seriesLabels?: Record<string, string>;
};

/** Hover card for the charts: names and values in text inks; the series colour only on its key. */
export default function ChartCustomTooltip({
  active,
  payload,
  label,
  valueFormatter = formatCurrency,
  seriesLabels = {},
}: ChartCustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="chart-tip">
      {label !== undefined && label !== null && <p className="chart-tip__label">{String(label)}</p>}
      {payload.map((entry, index) => {
        const color = entry.color || entry.fill || 'var(--color-chart-strong)';
        const rawName = entry.name !== undefined ? String(entry.name) : 'Nilai';
        const displayName = seriesLabels[rawName] || rawName;
        const formattedValue =
          typeof entry.value === 'number' ? valueFormatter(entry.value) : String(entry.value ?? 0);

        return (
          <div key={`tooltip-item-${rawName || index}`} className="chart-tip__row">
            <span className="chart-tip__name">
              <span className="chart-tip__key" style={{ background: color }} aria-hidden="true" />
              {displayName}
            </span>
            <span className="chart-tip__value">{formattedValue}</span>
          </div>
        );
      })}
    </div>
  );
}
