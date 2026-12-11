import { CheckIcon } from '../utils/icons';

interface FilterChipProps {
  active: boolean;
  label: string;
  onClick: () => void;
}

export default function FilterChip({ active, label, onClick }: FilterChipProps) {
  return (
    <button type="button" className="chip" aria-pressed={active} onClick={onClick}>
      {active ? <CheckIcon size={16} aria-hidden="true" /> : null}
      {label}
    </button>
  );
}
