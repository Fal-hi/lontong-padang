import { ChevronRightIcon } from '../utils/icons';

interface SectionTitleProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function SectionTitle({ title, actionLabel, onAction }: SectionTitleProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="section-title">{title}</h2>
      {actionLabel && onAction && (
        <button type="button" className="btn btn--text" onClick={onAction}>
          {actionLabel}
          <ChevronRightIcon size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
