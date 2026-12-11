import { useState, useCallback } from 'react';
import { PageContainer } from '../../components';
import { notify } from '../../stores/notificationStore';

interface CalculatorState {
  display: string;
  previousOperand: string;
  operator: string | null;
  waitingForOperand: boolean;
}

const INITIAL_STATE: CalculatorState = {
  display: '0',
  previousOperand: '',
  operator: null,
  waitingForOperand: false,
};

function formatDisplay(value: string): string {
  if (value === 'Error') return 'Error';
  const num = parseFloat(value);
  if (isNaN(num)) return value;
  if (value.includes('.') && value.endsWith('.')) return value;
  if (value.includes('.')) {
    const [intPart, decPart] = value.split('.');
    const formatted = parseInt(intPart, 10).toLocaleString('id-ID');
    return `${formatted},${decPart}`;
  }
  return num.toLocaleString('id-ID');
}

function calculate(left: string, right: string, op: string): string {
  const a = parseFloat(left);
  const b = parseFloat(right);
  if (isNaN(a) || isNaN(b)) return 'Error';
  switch (op) {
    case '+': return String(a + b);
    case '-': return String(a - b);
    case '×': return String(a * b);
    case '÷': return b === 0 ? 'Error' : String(a / b);
    default: return right;
  }
}

const BUTTONS: { label: string; span?: number; variant: 'num' | 'op' | 'func' }[] = [
  { label: 'AC', variant: 'func' },
  { label: '%', variant: 'func' },
  { label: '⌫', variant: 'func' },
  { label: '÷', variant: 'op' },
  { label: '7', variant: 'num' },
  { label: '8', variant: 'num' },
  { label: '9', variant: 'num' },
  { label: '×', variant: 'op' },
  { label: '4', variant: 'num' },
  { label: '5', variant: 'num' },
  { label: '6', variant: 'num' },
  { label: '-', variant: 'op' },
  { label: '1', variant: 'num' },
  { label: '2', variant: 'num' },
  { label: '3', variant: 'num' },
  { label: '+', variant: 'op' },
  { label: '0', span: 2, variant: 'num' },
  { label: ',', variant: 'num' },
  { label: '=', span: 1, variant: 'op' },
];

const KEY_NAME: Record<string, string> = {
  AC: 'Hapus semua',
  '%': 'Persen',
  '⌫': 'Hapus satu digit',
  '÷': 'Bagi',
  '×': 'Kali',
  '-': 'Kurang',
  '+': 'Tambah',
  '=': 'Sama dengan',
  ',': 'Koma',
};

export default function CalculatorPage() {
  const [state, setState] = useState<CalculatorState>(INITIAL_STATE);

  const handleButton = useCallback((label: string) => {
    setState((prev) => {
      if (label === 'AC') return INITIAL_STATE;
      if (label === '⌫') {
        if (prev.waitingForOperand) return prev;
        const newDisplay = prev.display.length > 1 ? prev.display.slice(0, -1) : '0';
        return { ...prev, display: newDisplay };
      }
      if (label === '%') {
        const num = parseFloat(prev.display);
        if (isNaN(num)) return prev;
        return { ...prev, display: String(num / 100) };
      }
      if (label === '=') {
        if (!prev.operator || !prev.previousOperand) return prev;
        const result = calculate(prev.previousOperand, prev.display, prev.operator);
        return { display: result, previousOperand: '', operator: null, waitingForOperand: true };
      }
      if (label === '+' || label === '-' || label === '×' || label === '÷') {
        if (prev.operator && !prev.waitingForOperand) {
          const result = calculate(prev.previousOperand, prev.display, prev.operator);
          return { display: result, previousOperand: result, operator: label, waitingForOperand: true };
        }
        return { ...prev, previousOperand: prev.display, operator: label, waitingForOperand: true };
      }
      if (label === ',') {
        if (prev.waitingForOperand) return { ...prev, display: '0,', waitingForOperand: false };
        if (prev.display.includes('.')) return prev;
        return { ...prev, display: prev.display + '.' };
      }
      if (/^[0-9]$/.test(label)) {
        if (prev.waitingForOperand) return { ...prev, display: label, waitingForOperand: false };
        const newDisplay = prev.display === '0' ? label : prev.display + label;
        return { ...prev, display: newDisplay };
      }
      return prev;
    });
  }, []);

  const expression = state.operator && state.previousOperand
    ? `${formatDisplay(state.previousOperand)} ${state.operator}`
    : '';

  const handleCopy = () => {
    try {
      navigator.clipboard?.writeText(state.display);
      notify.success(`Nominal ${formatDisplay(state.display)} berhasil disalin.`, 'Kalkulator');
    } catch {
      notify.info(`Hasil kalkulator: ${formatDisplay(state.display)}`, 'Kalkulator');
    }
  };

  const shown = formatDisplay(state.display);
  const size = shown.length > 12 ? 's' : shown.length > 8 ? 'm' : undefined;

  return (
    <PageContainer>
      <header className="screen-head">
        <h1 className="screen-title">Kalkulator</h1>
        <span className="text-sm text-ink-2">Ketuk layar untuk salin</span>
      </header>

      <div className="calc">
        <button
          type="button"
          className="calc__display"
          onClick={handleCopy}
          aria-label={`Hasil ${shown}. Ketuk untuk menyalin`}
        >
          <span className="calc__expr" aria-hidden="true">
            {expression}
          </span>
          <output className="calc__value" data-size={size} aria-live="polite">
            {shown}
          </output>
        </button>

        <div className="calc__keys">
          {BUTTONS.map((btn) => (
            <button
              type="button"
              key={btn.label}
              className={`calc__key${btn.variant === 'op' ? ' calc__key--op' : btn.variant === 'func' ? ' calc__key--fn' : ''}${btn.span === 2 ? ' calc__key--wide' : ''}`}
              aria-label={KEY_NAME[btn.label]}
              onClick={() => handleButton(btn.label === ',' ? '.' : btn.label)}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>
    </PageContainer>
  );
}
