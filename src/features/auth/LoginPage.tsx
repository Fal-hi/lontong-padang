import { useState } from 'react';
import { z } from 'zod';
import { useAuthStore } from '../../stores/authStore';
import { useNavStore } from '../../stores/navStore';
import Logo from '../../components/Logo';
import { mockUser } from '../../mock';
import { APP_VERSION, DEMO_CREDENTIALS, LOGIN_LOADING_MS, STORAGE_KEYS } from '../../constants';
import { notify } from '../../stores/notificationStore';
import { authService } from '../../services/supabaseService';
import { isSupabaseConfigured } from '../../lib/supabase';
import { enterGuestMode } from '../../lib/guest';
import { AlertCircleIcon, CheckCircleIcon, OfflineIcon, SpinnerIcon } from '../../utils/icons';

const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email wajib diisi')
    .refine((val) => val.includes('@'), {
      message: 'Gunakan alamat email untuk login',
    }),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
});

export default function LoginPage() {
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.REMEMBERED_EMAIL) ?? '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEYS.REMEMBERED_EMAIL));
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const login = useAuthStore((s) => s.login);
  const navigate = useNavStore((s) => s.navigate);

  const isMockMode = import.meta.env.DEV === true && import.meta.env.VITE_USE_MOCK === 'true';
  const demoCredentials = isMockMode ? DEMO_CREDENTIALS : null;

  const handleRememberMeChange = (checked: boolean) => {
    setRememberMe(checked);
    if (!checked) {
      try {
        localStorage.removeItem(STORAGE_KEYS.REMEMBERED_EMAIL);
      } catch {
        // Abaikan error localStorage
      }
    }
  };

  const handleLogin = async () => {
    setError(null);

    const result = loginSchema.safeParse({ email: email.trim(), password });
    if (!result.success) {
      const firstError = result.error.issues[0];
      const errMsg = firstError?.message ?? 'Mohon isi semua kolom';
      setError(errMsg);
      notify.warning(errMsg, 'Data Belum Lengkap');
      return;
    }

    const cleanEmail = result.data.email;
    const cleanPassword = result.data.password;

    setLoading(true);

    const isMockMode = import.meta.env.DEV === true && import.meta.env.VITE_USE_MOCK === 'true';

    const persistRememberedEmail = (targetEmail: string) => {
      try {
        if (rememberMe) {
          localStorage.setItem(STORAGE_KEYS.REMEMBERED_EMAIL, targetEmail);
        } else {
          localStorage.removeItem(STORAGE_KEYS.REMEMBERED_EMAIL);
        }
      } catch {
        // Abaikan error localStorage
      }
    };

    // 1. Try Supabase Auth if configured
    if (isSupabaseConfigured) {
      const { user, error: authError } = await authService.signIn(
        cleanEmail,
        cleanPassword,
      );

      if (user) {
        persistRememberedEmail(cleanEmail);
        login(user);
        notify.success(`Selamat datang kembali, ${user.fullName}!`, 'Berhasil Masuk');
        navigate('dashboard');
        setLoading(false);
        return;
      }

      // If Supabase returned an error and it's not the fallback demo credentials in mock mode
      if (
        !isMockMode ||
        !DEMO_CREDENTIALS ||
        cleanEmail !== DEMO_CREDENTIALS.email ||
        cleanPassword !== DEMO_CREDENTIALS.password
      ) {
        const errMsg = authError ?? 'Email atau kata sandi salah';
        setError(errMsg);
        notify.danger(errMsg, 'Gagal Masuk');
        setLoading(false);
        return;
      }
    }

    // 2. Demo credentials fallback (hanya aktif saat mode mock diizinkan di development)
    if (
      isMockMode &&
      DEMO_CREDENTIALS &&
      cleanEmail === DEMO_CREDENTIALS.email &&
      cleanPassword === DEMO_CREDENTIALS.password
    ) {
      await new Promise((resolve) => setTimeout(resolve, LOGIN_LOADING_MS));
      persistRememberedEmail(cleanEmail);
      login(mockUser);
      notify.success(`Selamat datang kembali, ${mockUser.fullName}! (Mode Demo)`, 'Berhasil Masuk');
      navigate('dashboard');
      setLoading(false);
      return;
    }

    const errMsg = 'Email atau kata sandi salah';
    setError(errMsg);
    notify.danger(errMsg, 'Gagal Masuk');
    setLoading(false);
  };

  return (
    <main className="login">
      <div className="login__body">
        <div className="login__head">
          <Logo size="md" />
          <h1 className="screen-title">Selamat Datang</h1>
          <p className="text-ink-2">Masuk ke aplikasi Lontong Padang</p>
        </div>

        {error && (
          <div className="alert" role="alert">
            <p className="alert__title">
              <AlertCircleIcon size={18} aria-hidden="true" />
              {error}
            </p>
          </div>
        )}

        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!loading) void handleLogin();
          }}
        >
          <div className="field">
            <label htmlFor="login-email" className="field__label">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              inputMode="email"
              className="input"
              placeholder="Masukkan email Anda"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(error)}
            />
          </div>

          <div className="field">
            <label htmlFor="login-password" className="field__label">
              Kata Sandi
            </label>
            <div className="pw">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="input"
                placeholder="Masukkan kata sandi Anda"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                autoComplete="current-password"
                aria-invalid={Boolean(error)}
              />
              <button
                type="button"
                className="btn btn--text"
                aria-pressed={showPassword}
                aria-controls="login-password"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </div>
          </div>

          <label className="check">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => handleRememberMeChange(e.target.checked)}
            />
            <span>Ingat saya</span>
          </label>

          <button
            type="submit"
            className="btn btn--primary btn--lg btn--block"
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? <SpinnerIcon size={20} className="spin" aria-hidden="true" /> : null}
            {loading ? 'Masuk...' : 'Masuk'}
          </button>

          {demoCredentials && (
            <button
              type="button"
              className="btn btn--secondary btn--block btn--stack"
              onClick={() => {
                setEmail(demoCredentials.email);
                setPassword(demoCredentials.password);
                setError(null);
                notify.info(`Akun demo (${demoCredentials.email} / ${demoCredentials.password}) diisi otomatis.`, 'Kredensial Demo');
              }}
            >
              <span>Gunakan Akun Demo</span>
              <span className="btn__sub">({demoCredentials.email} / {demoCredentials.password})</span>
            </button>
          )}
        </form>

        <button type="button" className="btn btn--secondary btn--block" onClick={enterGuestMode}>
          Masuk sebagai Tamu
        </button>

        <div className="login__foot">
          <span className={`tag ${isSupabaseConfigured ? 'tag--done' : 'tag--note'}`}>
            {isSupabaseConfigured ? (
              <CheckCircleIcon size={16} aria-hidden="true" />
            ) : (
              <OfflineIcon size={16} aria-hidden="true" />
            )}
            {isSupabaseConfigured ? 'Supabase Aktif' : 'Mode Demo (Offline)'}
          </span>
          <span className="mono">v{APP_VERSION}</span>
        </div>
      </div>
    </main>
  );
}
