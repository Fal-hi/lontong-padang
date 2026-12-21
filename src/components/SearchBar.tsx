import { useEffect, useId, useRef } from 'react';
import { SearchIcon, CloseIcon } from '../utils/icons';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  /** Asked once on mount; true focuses the field (the header's search key). */
  shouldFocus?: () => boolean;
}

export default function SearchBar({
  value,
  onChange,
  placeholder = 'Cari...',
  label = 'Cari',
  shouldFocus,
}: SearchBarProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (shouldFocus?.()) inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);
  return (
    <div className="search" role="search">
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <SearchIcon size={20} className="search__icon" aria-hidden="true" />
      <input
        ref={inputRef}
        id={id}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        className="input"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="icon-btn search__clear"
          aria-label="Hapus pencarian"
        >
          <CloseIcon size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
