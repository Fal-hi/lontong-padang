interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
  /** Centre the mark over the word (splash); default sits on the left edge. */
  centered?: boolean;
}

const sizeMap = {
  sm: { box: 40, icon: 20, text: 'var(--text-lg)' },
  md: { box: 56, icon: 28, text: 'var(--text-xl)' },
  lg: { box: 80, icon: 40, text: 'var(--text-2xl)' },
};

export default function Logo({ size = 'md', showText = true, className, centered }: LogoProps) {
  const s = sizeMap[size];

  return (
    <div className={`logo${centered ? ' logo--center' : ''}${className ? ` ${className}` : ''}`}>
      <span className="logo__mark" style={{ width: s.box, height: s.box }} aria-hidden="true">
        <svg
          width={s.icon}
          height={s.icon}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </svg>
      </span>
      {showText && (
        <span className="logo__word" style={{ fontSize: s.text }}>
          Lontong Padang
        </span>
      )}
    </div>
  );
}
