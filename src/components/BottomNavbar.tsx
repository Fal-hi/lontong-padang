import { useState, type ComponentType } from 'react';
import { useNavStore } from '../stores/navStore';
import { useAuthStore } from '../stores/authStore';
import type { NavPage } from '../types';
import {
  CalculatorIcon,
  ChartIcon,
  HomeIcon,
  MenuIcon,
  MoreIcon,
  OrdersIcon,
  PlusIcon,
  SettingsIcon,
} from '../utils/icons';
import BottomSheet from './ui/BottomSheet';

interface Destination {
  page: NavPage;
  label: string;
  Icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean | 'true' }>;
}

const DEST: Record<NavPage, Destination> = {
  dashboard: { page: 'dashboard', label: 'Beranda', Icon: HomeIcon },
  orders: { page: 'orders', label: 'Pesanan', Icon: OrdersIcon },
  reports: { page: 'reports', label: 'Laporan', Icon: ChartIcon },
  menu: { page: 'menu', label: 'Menu', Icon: MenuIcon },
  calculator: { page: 'calculator', label: 'Kalkulator', Icon: CalculatorIcon },
  settings: { page: 'settings', label: 'Pengaturan', Icon: SettingsIcon },
};

/**
 * Five slots: Beranda, Pesanan, the new-order key, one slot by role, Lainnya.
 * The owner reads reports daily; a cashier marks menu items sold out during service.
 * Every destination stays reachable for both roles; only the order differs.
 */
function slotsFor(isOwner: boolean): { fourth: Destination; more: Destination[] } {
  return isOwner
    ? { fourth: DEST.reports, more: [DEST.menu, DEST.calculator, DEST.settings] }
    : { fourth: DEST.menu, more: [DEST.reports, DEST.calculator, DEST.settings] };
}

export default function BottomNavbar() {
  const currentPage = useNavStore((s) => s.currentPage);
  const navigate = useNavStore((s) => s.navigate);
  const openNewOrder = useNavStore((s) => s.openNewOrder);
  const role = useAuthStore((s) => s.user?.role);
  const isOwner = role === 'owner' || role === 'super_admin';
  const [moreOpen, setMoreOpen] = useState(false);

  const { fourth, more } = slotsFor(isOwner);
  const moreActive = more.some((d) => d.page === currentPage);

  const tab = (d: Destination) => (
    <button
      key={d.page}
      type="button"
      className="tab"
      aria-current={currentPage === d.page ? 'page' : undefined}
      onClick={() => navigate(d.page)}
    >
      <span className="tab__icon">
        <d.Icon size={22} aria-hidden="true" />
      </span>
      <span className="tab__label">{d.label}</span>
    </button>
  );

  return (
    <>
      <nav className="tabbar" aria-label="Navigasi utama">
        <div className="tabbar__row">
          {tab(DEST.dashboard)}
          {tab(DEST.orders)}
          <button
            type="button"
            className="tab tab--new"
            onClick={openNewOrder}
            aria-label="Pesanan baru"
            data-testid="open-new-order"
          >
            <span className="tab__key">
              <PlusIcon size={24} aria-hidden="true" />
            </span>
            <span className="tab__label" aria-hidden="true">Baru</span>
          </button>
          {tab(fourth)}
          <button
            type="button"
            className="tab"
            aria-current={moreActive ? 'page' : undefined}
            aria-haspopup="dialog"
            onClick={() => setMoreOpen(true)}
          >
            <span className="tab__icon">
              <MoreIcon size={22} aria-hidden="true" />
            </span>
            <span className="tab__label">Lainnya</span>
          </button>
        </div>
      </nav>

      <BottomSheet open={moreOpen} onClose={() => setMoreOpen(false)} title="Lainnya">
        <ul className="sheet-list">
          {more.map((d) => (
            <li key={d.page}>
              <button
                type="button"
                className="sheet-list__item"
                aria-current={currentPage === d.page ? 'page' : undefined}
                onClick={() => {
                  setMoreOpen(false);
                  navigate(d.page);
                }}
              >
                <d.Icon size={22} aria-hidden="true" />
                {d.label}
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </>
  );
}
