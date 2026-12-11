interface ScreenSkeletonProps {
  /** Card-shaped rows to sketch below the heading. */
  rows?: number;
  label?: string;
}

/** Shown while a screen's code is loading: the shape of a heading and a list, never a spinner. */
export default function ScreenSkeleton({ rows = 4, label = 'Memuat layar' }: ScreenSkeletonProps) {
  return (
    <div className="skeleton" role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      <div className="skeleton__block" style={{ width: '40%', height: 28 }} aria-hidden="true" />
      <div className="skeleton__block" style={{ height: 48 }} aria-hidden="true" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton__block" style={{ height: 120 }} aria-hidden="true" />
      ))}
    </div>
  );
}
