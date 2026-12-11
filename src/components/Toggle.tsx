interface ToggleProps {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  /** The switch's accessible name: say what it turns on, and for what. */
  label?: string;
}

/** An on/off switch with a 48px hit area; state is read from aria-checked, not colour alone. */
export default function Toggle({ checked, onChange, disabled, label }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={onChange}
      disabled={disabled}
    >
      <span className="switch__track" aria-hidden="true">
        <span className="switch__thumb" />
      </span>
    </button>
  );
}
