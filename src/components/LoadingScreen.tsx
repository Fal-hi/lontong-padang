import { SpinnerIcon } from '../utils/icons';

interface LoadingScreenProps {
  message?: string;
}

export default function LoadingScreen({ message = 'Memuat...' }: LoadingScreenProps) {
  return (
    <div className="splash" role="status">
      <div className="splash__inner">
        <SpinnerIcon size={24} className="spin" aria-hidden="true" />
        <span>{message}</span>
      </div>
    </div>
  );
}
