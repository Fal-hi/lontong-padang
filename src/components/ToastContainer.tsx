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

export default function ToastContainer() {
  const notifications = useNotificationStore((s) => s.notifications);
  const dismissNotification = useNotificationStore((s) => s.dismissNotification);

  return (
    <aside aria-label="Pemberitahuan" aria-live="polite" className="toasts">
      {notifications.map((item) => (
        <ToastCard key={item.id} item={item} onDismiss={dismissNotification} />
      ))}
    </aside>
  );
}
