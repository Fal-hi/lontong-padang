import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CloseIcon } from '../../utils/icons';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** While true the sheet cannot be dismissed (a request is in flight). */
  busy?: boolean;
  size?: 'auto' | 'tall';
  testId?: string;
}

/**
 * A bottom sheet on the native <dialog>: focus is trapped and restored,
 * Escape and a tap on the backdrop close it, and it stays open while busy.
 */
export default function BottomSheet({
  open,
  onClose,
  title,
  children,
  footer,
  busy = false,
  size = 'auto',
  testId,
}: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // The latest props, for the native close handler below.
  const latest = useRef({ open, busy, onClose });
  useEffect(() => {
    latest.current = { open, busy, onClose };
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  const requestClose = () => {
    if (!busy) onClose();
  };

  // The browser can close the dialog without asking: Chrome ignores
  // preventDefault on a second Escape or Android back gesture in a row.
  // Keep React state and the dialog in step when that happens.
  const handleNativeClose = () => {
    const dialog = ref.current;
    // Unmounted, or already reopened (StrictMode remounts close then reopen it).
    if (!dialog || dialog.open) return;
    const { open: isOpen, busy: isBusy, onClose: close } = latest.current;
    // Closed because state said so: nothing to sync.
    if (!isOpen) return;
    // A request is in flight: the sheet stays.
    if (isBusy) {
      dialog.showModal();
      return;
    }
    close();
  };

  return (
    <dialog
      ref={ref}
      className="sheet"
      data-size={size}
      aria-labelledby={titleId}
      data-testid={testId}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      onClose={handleNativeClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div className="sheet__inner">
        <div className="sheet__head">
          <span className="sheet__grip" aria-hidden="true" />
          <h2 id={titleId} className="sheet__title">
            {title}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Tutup"
            onClick={requestClose}
            disabled={busy}
          >
            <CloseIcon size={22} aria-hidden="true" />
          </button>
        </div>
        <div className="sheet__body">{open ? children : null}</div>
        {footer && open ? <div className="sheet__foot">{footer}</div> : null}
      </div>
    </dialog>
  );
}
