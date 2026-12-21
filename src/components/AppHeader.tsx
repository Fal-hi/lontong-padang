import { useAuthStore } from '../stores/authStore';
import { useStoreStore } from '../stores/storeStore';
import { useNavStore } from '../stores/navStore';
import { useSoundStore } from '../stores/soundStore';
import { AppAvatar } from '../components';
import { BellIcon, SearchIcon, VolumeIcon, VolumeMuteIcon } from '../utils/icons';
import { notify } from '../stores/notificationStore';
import { sound } from '../utils/sound';
import { requestOrderSearchFocus } from './orderActions';

function shortDate(): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).format(new Date());
}

export default function AppHeader() {
  const user = useAuthStore((s) => s.user);
  const store = useStoreStore((s) => s.store);
  const navigate = useNavStore((s) => s.navigate);
  const currentPage = useNavStore((s) => s.currentPage);
  const navigateWithOrderFilter = useNavStore((s) => s.navigateWithOrderFilter);
  const soundEnabled = useSoundStore((s) => s.soundEnabled);
  const toggleSound = useSoundStore((s) => s.toggleSound);

  return (
    <header className="topbar appbar">
      <button
        type="button"
        onClick={() => navigate('settings')}
        className="topbar__who"
        aria-label={`Pengaturan, masuk sebagai ${user?.fullName ?? 'pengguna'}`}
      >
        <AppAvatar user={user} size="md" />
        <span className="min-w-0">
          <span className="topbar__store">{store.name}</span>
          <span className="topbar__date">{shortDate()}</span>
        </span>
      </button>

      <button
        type="button"
        className="icon-btn"
        aria-pressed={soundEnabled}
        aria-label="Suara pesanan"
        onClick={() => {
          const next = toggleSound();
          if (next) {
            sound.preview();
            notify.info('Efek suara pesanan diaktifkan.', 'Suara Notifikasi');
          } else {
            notify.info('Efek suara pesanan dibisukan (hening).', 'Suara Notifikasi');
          }
        }}
      >
        {soundEnabled ? (
          <VolumeIcon size={22} aria-hidden="true" />
        ) : (
          <VolumeMuteIcon size={22} aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={() => {
          if (currentPage === 'orders') {
            // Already on the list: its search field is on screen; keep the cashier's filters.
            const field = document.querySelector<HTMLInputElement>('.screen [role="search"] input');
            field?.scrollIntoView({ block: 'center' });
            field?.focus();
            return;
          }
          // Search every loaded order, not only today's: an older order is the usual thing to look up.
          requestOrderSearchFocus();
          navigateWithOrderFilter({ search: '', date: 'all', status: 'all', payment: 'all', source: 'all' });
        }}
        aria-label="Cari pesanan"
      >
        <SearchIcon size={22} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={() => {
          notify.info('Aplikasi Lontong Padang siap menerima pesanan.', 'Sistem Siap');
        }}
        aria-label="Notifikasi"
      >
        <BellIcon size={22} aria-hidden="true" />
      </button>
    </header>
  );
}
