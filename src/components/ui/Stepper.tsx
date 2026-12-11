import { MinusIcon, PlusIcon } from '../../utils/icons';

interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  /** What is being counted, read out on each button ("Kurangi Kerupuk"). */
  label: string;
  min?: number;
  disabled?: boolean;
}

export default function Stepper({ value, onChange, label, min = 1, disabled = false }: StepperProps) {
  return (
    <div className="stepper" role="group" aria-label={`Jumlah ${label}`}>
      <button
        type="button"
        className="stepper__btn"
        aria-label={`Kurangi ${label}`}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
      >
        <MinusIcon size={20} aria-hidden="true" />
      </button>
      <output className="stepper__val" aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        className="stepper__btn stepper__btn--plus"
        aria-label={`Tambah ${label}`}
        disabled={disabled}
        onClick={() => onChange(value + 1)}
      >
        <PlusIcon size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
