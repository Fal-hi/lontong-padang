import { createJSONStorage } from 'zustand/middleware';
import type { User } from '../types';

// Guest mode: a visitor tours the app on sample data. Nothing reaches Supabase and
// nothing outlives the browser tab, so it can stay on in production for a portfolio.
const GUEST_FLAG = 'lonpad-jauh-guest';

// Read once at load; entering or leaving guest mode reloads, so every store starts clean.
export const isGuestMode =
  typeof sessionStorage !== 'undefined' && sessionStorage.getItem(GUEST_FLAG) === '1';

export const GUEST_USER: User = {
  id: 'guest',
  storeId: 'store-1',
  username: 'tamu',
  fullName: 'Tamu Demo',
  email: 'tamu@demo.local',
  role: 'owner',
};

// Guests write to sessionStorage: separate from a real user's localStorage cache, gone when the tab closes.
export const appStorage = createJSONStorage(() => (isGuestMode ? sessionStorage : localStorage));

export function enterGuestMode() {
  sessionStorage.setItem(GUEST_FLAG, '1');
  window.location.reload();
}

export function leaveGuestMode() {
  sessionStorage.clear();
  window.location.reload();
}
