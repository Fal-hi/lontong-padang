import { useId, useState } from "react";
import { PageContainer, AppAvatar, Toggle } from "../../components";
import { useAuthStore } from "../../stores/authStore";
import { useNavStore } from "../../stores/navStore";
import { useThemeStore } from "../../stores/themeStore";
import { useStoreStore } from "../../stores/storeStore";
import { useSoundStore } from "../../stores/soundStore";
import { notify } from "../../stores/notificationStore";
import { sound } from "../../utils/sound";
import { APP_VERSION } from "../../constants";
import {
  LogoutIcon,
  MoonIcon,
  GlobeIcon,
  BellIcon,
  CrownIcon,
  BadgeCheckIcon,
  InfoIcon,
  SaveIcon,
  VolumeIcon,
  VolumeMuteIcon,
} from "../../utils/icons";

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavStore((s) => s.navigate);
  const store = useStoreStore((s) => s.store);
  const updateStore = useStoreStore((s) => s.updateStore);

  const colorScheme = useThemeStore((s) => s.colorScheme);
  const toggleTheme = useThemeStore((s) => s.toggleColorScheme);

  const soundEnabled = useSoundStore((s) => s.soundEnabled);
  const toggleSound = useSoundStore((s) => s.toggleSound);

  const [notifications, setNotifications] = useState(true);
  const [language, setLanguage] = useState("id");
  const [storeName, setStoreName] = useState(store.name);
  const [storeAddress, setStoreAddress] = useState(store.address ?? "");
  const [storePhone, setStorePhone] = useState(store.phone ?? "");
  const [saved, setSaved] = useState(false);

  const isDark = colorScheme === "dark";
  const isOwner = user?.role === "owner" || user?.role === "super_admin";
  const uid = useId();

  const handleLogout = () => {
    logout();
    notify.warning(
      "Anda telah keluar dari aplikasi Lontong Padang.",
      "Sesi Berakhir",
    );
    navigate("dashboard");
  };

  const handleSaveStore = () => {
    updateStore({
      name: storeName.trim() || store.name,
      address: storeAddress.trim(),
      phone: storePhone.trim(),
    });
    setSaved(true);
    notify.success(
      "Informasi profil toko berhasil diperbarui.",
      "Pengaturan Disimpan",
    );
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <PageContainer>
      <h1 className="screen-title">Pengaturan</h1>

      <section className="section" aria-labelledby={`${uid}-store`}>
        <h2 id={`${uid}-store`} className="section-title">
          Profil Toko
        </h2>
        <div className="panel">
          <div className="field">
            <label htmlFor={`${uid}-name`} className="field__label">
              Nama Toko
            </label>
            <input
              id={`${uid}-name`}
              type="text"
              className="input"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              readOnly={!isOwner}
              autoComplete="organization"
            />
          </div>
          <div className="field">
            <label htmlFor={`${uid}-addr`} className="field__label">
              Alamat
            </label>
            <input
              id={`${uid}-addr`}
              type="text"
              className="input"
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              readOnly={!isOwner}
              autoComplete="street-address"
            />
          </div>
          <div className="field">
            <label htmlFor={`${uid}-phone`} className="field__label">
              No. Telepon
            </label>
            <input
              id={`${uid}-phone`}
              type="tel"
              inputMode="tel"
              className="input"
              value={storePhone}
              onChange={(e) => setStorePhone(e.target.value)}
              readOnly={!isOwner}
              autoComplete="tel"
            />
          </div>
          <dl className="facts">
            <dt>Mata uang</dt>
            <dd>IDR</dd>
            <dt>Zona waktu</dt>
            <dd>{store.timezone}</dd>
            <dt>ID toko</dt>
            <dd className="mono">{store.id}</dd>
          </dl>
          {isOwner ? (
            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={handleSaveStore}
            >
              {saved ? (
                <>
                  <BadgeCheckIcon size={20} aria-hidden="true" /> Tersimpan
                </>
              ) : (
                <>
                  <SaveIcon size={20} aria-hidden="true" /> Simpan Profil
                </>
              )}
            </button>
          ) : (
            <p className="notice">
              <InfoIcon size={18} aria-hidden="true" />
              <span>Profil warung hanya dapat diubah oleh peran pemilik (super_admin).</span>
            </p>
          )}
        </div>
      </section>

      <section className="section" aria-labelledby={`${uid}-account`}>
        <h2 id={`${uid}-account`} className="section-title">
          Akun
        </h2>
        <div className="panel">
          <div className="account">
            <AppAvatar user={user} size="lg" />
            <div className="account__text">
              <span className="account__name">{user?.fullName ?? "Pengguna"}</span>
              <span className="account__mail">{user?.email ?? ""}</span>
              <span className={`tag ${isOwner ? "tag--done" : "tag--note"}`}>
                {isOwner ? (
                  <CrownIcon size={16} aria-hidden="true" />
                ) : (
                  <BadgeCheckIcon size={16} aria-hidden="true" />
                )}
                {isOwner ? "Pemilik (Admin)" : "Staf"}
              </span>
            </div>
          </div>
          <dl className="facts">
            <dt>Pemilik</dt>
            <dd>kelola menu, pesanan, pengeluaran, penutupan hari, dan laporan keuangan.</dd>
            <dt>Staf</dt>
            <dd>tambah/ubah menu, catat &amp; proses pesanan.</dd>
          </dl>
        </div>
      </section>

      <section className="section" aria-labelledby={`${uid}-prefs`}>
        <h2 id={`${uid}-prefs`} className="section-title">
          Preferensi
        </h2>
        <ul className="list">
          <li className="setting">
            <MoonIcon size={20} aria-hidden="true" />
            <span className="setting__text">
              <span className="setting__title" id={`${uid}-dark`}>
                Mode Gelap
              </span>
              <span className="setting__desc">
                {isDark ? "Tema gelap aktif" : "Beralih ke tema gelap"}
              </span>
            </span>
            <Toggle
              checked={isDark}
              onChange={() => {
                toggleTheme();
                notify.info(
                  isDark ? "Mode terang diaktifkan." : "Mode gelap diaktifkan.",
                  "Tema Tampilan",
                );
              }}
              label="Mode Gelap"
            />
          </li>
          <li className="setting">
            {soundEnabled ? (
              <VolumeIcon size={20} aria-hidden="true" />
            ) : (
              <VolumeMuteIcon size={20} aria-hidden="true" />
            )}
            <span className="setting__text">
              <span className="setting__title">Suara Notifikasi</span>
              <span className="setting__desc">
                {soundEnabled ? "Lonceng pesanan & status aktif" : "Efek suara dibisukan (hening)"}
              </span>
            </span>
            <Toggle
              checked={soundEnabled}
              onChange={() => {
                const next = toggleSound();
                if (next) {
                  sound.preview();
                  notify.info("Efek suara pesanan diaktifkan.", "Suara Notifikasi");
                } else {
                  notify.info("Efek suara pesanan dinonaktifkan (hening).", "Suara Notifikasi");
                }
              }}
              label="Suara Notifikasi"
            />
          </li>
          <li className="setting">
            <GlobeIcon size={20} aria-hidden="true" />
            <span className="setting__text">
              <label htmlFor={`${uid}-lang`} className="setting__title">
                Bahasa
              </label>
              <span className="setting__desc">Pilih bahasa Anda</span>
            </span>
            <select
              id={`${uid}-lang`}
              className="input"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                notify.info(
                  e.target.value === "id" ? "Bahasa Indonesia aktif" : "English language selected",
                  "Pengaturan Bahasa",
                );
              }}
            >
              <option value="id">Indonesia</option>
              <option value="en">English</option>
            </select>
          </li>
          <li className="setting">
            <BellIcon size={20} aria-hidden="true" />
            <span className="setting__text">
              <span className="setting__title">Notifikasi</span>
              <span className="setting__desc">Notifikasi push</span>
            </span>
            <Toggle
              checked={notifications}
              onChange={() => {
                setNotifications((v) => {
                  const next = !v;
                  notify.info(
                    next ? "Notifikasi push diaktifkan." : "Notifikasi push dinonaktifkan.",
                    "Notifikasi",
                  );
                  return next;
                });
              }}
              label="Notifikasi"
            />
          </li>
        </ul>
      </section>

      <button type="button" className="btn btn--quiet-danger btn--block" onClick={handleLogout}>
        <LogoutIcon size={20} aria-hidden="true" />
        Keluar
      </button>

      <p className="text-center text-sm text-muted">
        {store.name}, versi <span className="mono">{APP_VERSION}</span>
      </p>
    </PageContainer>
  );
}
