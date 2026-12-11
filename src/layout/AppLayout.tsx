import type { ReactNode } from 'react';
import AppHeader from '../components/AppHeader';
import BottomNavbar from '../components/BottomNavbar';
import ConnectionBanner from '../components/ConnectionBanner';

interface AppLayoutProps {
  children: ReactNode;
  /**
   * tabs: the top bar and the bottom tab bar (the default).
   * task: a screen with one job (new order, order detail) that brings its own
   * back bar and keeps the thumb zone for its own action.
   */
  variant?: 'tabs' | 'task';
}

export default function AppLayout({ children, variant = 'tabs' }: AppLayoutProps) {
  return (
    <div className="app-shell">
      <div className="app-column">
        {variant === 'tabs' ? <AppHeader /> : null}
        <ConnectionBanner />
        <main className={`app-main app-main--${variant}`}>{children}</main>
        {variant === 'tabs' ? <BottomNavbar /> : null}
      </div>
    </div>
  );
}
