import Logo from '../../components/Logo';
import { SpinnerIcon } from '../../utils/icons';

export default function SplashScreen() {
  return (
    <div className="splash" role="status">
      <div className="splash__inner">
        <Logo size="lg" centered />
        <SpinnerIcon size={22} className="spin" aria-hidden="true" />
        <span>Menyiapkan dasbor Anda…</span>
      </div>
    </div>
  );
}
