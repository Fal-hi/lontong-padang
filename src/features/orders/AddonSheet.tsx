import BottomSheet from '../../components/ui/BottomSheet';
import Stepper from '../../components/ui/Stepper';
import { formatCurrency } from '../../utils';

export interface AddonOption {
  id: string;
  name: string;
  price: number;
}

interface AddonSheetProps {
  open: boolean;
  onClose: () => void;
  productName: string;
  options: AddonOption[];
  /** addon id to quantity; 0 or absent means not added */
  value: Record<string, number>;
  onChange: (addonId: string, quantity: number) => void;
}

/** Add-ons for one order line, each with its own quantity, as the order model counts them. */
export default function AddonSheet({
  open,
  onClose,
  productName,
  options,
  value,
  onChange,
}: AddonSheetProps) {
  const total = options.reduce((s, a) => s + a.price * (value[a.id] ?? 0), 0);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`Add-on ${productName}`}
      testId="addon-sheet"
      footer={
        <button type="button" className="btn btn--primary btn--lg" onClick={onClose}>
          Selesai
        </button>
      }
    >
      <ul className="cart__lines">
        {options.map((a) => (
          <li key={a.id} className="line">
            <div className="line__head">
              <span className="line__name">{a.name}</span>
              <span className="line__meta">{formatCurrency(a.price)}</span>
            </div>
            <Stepper
              value={value[a.id] ?? 0}
              min={0}
              label={a.name}
              onChange={(n) => onChange(a.id, Math.max(0, n))}
            />
          </li>
        ))}
      </ul>
      <dl className="totals">
        <dt>Total add-on</dt>
        <dd>{formatCurrency(total)}</dd>
      </dl>
    </BottomSheet>
  );
}
