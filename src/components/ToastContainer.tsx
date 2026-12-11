import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNotificationStore, type NotificationItem } from '../stores/notificationStore';
import {
  CheckCircleIcon,
  AlertCircleIcon,
  AlertTriangleIcon,
  InfoIcon,
  CloseIcon,
} from '../utils/icons';

const ICONS = {
  success: CheckCircleIcon,
  danger: AlertCircleIcon,
  warning: AlertTriangleIcon,
  info: InfoIcon,
};

function ToastCard({
  item,
  onDismiss,
}: {
  item: NotificationItem;
  onDismiss: (id: string) => void;
}) {
  const Icon = ICONS[item.type] ?? InfoIcon;
  const urgent = item.type === 'danger' || item.type === 'warning';

  return (
    <div className="toast" data-type={item.type} role={urgent ? 'alert' : undefined}>
      <Icon size={20} aria-hidden="true" />
      <p className="toast__text">
        <span className="toast__title">{item.title}</span>
        {item.message}
      </p>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        onClick={() => onDismiss(item.id)}
        className="icon-btn"
      >
        <CloseIcon size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

const topmostOpenDialog = () => {
  const open = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
  return open.length ? open[open.length - 1] : null;
};

/**
 * A modal sheet (showModal) makes everything outside it inert, toasts included,
 * and a popover outside it stays inert too. So while a sheet is open the toast
 * region moves inside that dialog, where it can be read, tapped and announced.
 */
function useToastHost() {
  const [host, setHost] = useState<HTMLDialogElement | null>(null);
  useEffect(() => {
    const sync = () => setHost(topmostOpenDialog());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    return () => observer.disconnect();
  }, []);
  return host;
}

export default function ToastContainer() {
  const notifications = useNotificationStore((s) => s.notifications);
  const dismissNotification = useNotificationStore((s) => s.dismissNotification);
  const host = useToastHost();

  const region = (
    <aside aria-label="Pemberitahuan" aria-live="polite" className="toasts">
      {notifications.map((item) => (
        <ToastCard key={item.id} item={item} onDismiss={dismissNotification} />
      ))}
    </aside>
  );

  return host ? createPortal(region, host) : region;
}
