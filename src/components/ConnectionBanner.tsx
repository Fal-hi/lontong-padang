import { useSyncExternalStore } from 'react';
import { OfflineIcon } from '../utils/icons';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

const getOnline = () => navigator.onLine;
const getServerOnline = () => true;

/** A plain line under the top bar while the browser reports no connection. */
export default function ConnectionBanner() {
  const online = useSyncExternalStore(subscribe, getOnline, getServerOnline);
  if (online) return null;
  return (
    <div className="connection" role="status">
      <OfflineIcon size={18} aria-hidden="true" />
      <span>Tidak ada koneksi. Data mungkin belum terbaru dan menyimpan butuh internet.</span>
    </div>
  );
}
