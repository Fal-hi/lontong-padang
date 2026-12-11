import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangleIcon, RotateCcwIcon } from '../../utils/icons';

interface ScreenErrorBoundaryProps {
  children: ReactNode;
  /** The login screen has no layout around it, so it fills the viewport. */
  fullScreen?: boolean;
}

interface ScreenErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches a screen that fails to render, most often a lazy chunk that could
 * not be downloaded (signal lost, or a deploy replaced the hashed files).
 * React.lazy keeps a failed import, so "Coba lagi" reloads the page.
 * Give it a key per screen: moving to another screen clears the error.
 */
export default class ScreenErrorBoundary extends Component<
  ScreenErrorBoundaryProps,
  ScreenErrorBoundaryState
> {
  state: ScreenErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ScreenErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Layar gagal dimuat', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const card = (
      <div className="alert" role="alert">
        <p className="alert__title">
          <AlertTriangleIcon size={20} aria-hidden="true" />
          Halaman gagal dimuat
        </p>
        <p>Periksa koneksi internet, lalu coba lagi.</p>
        <p className="alert__detail">{error.message}</p>
        <button type="button" className="btn btn--secondary" onClick={() => window.location.reload()}>
          <RotateCcwIcon size={20} aria-hidden="true" />
          Coba lagi
        </button>
      </div>
    );

    return this.props.fullScreen ? (
      <main className="login">
        <div className="login__body">{card}</div>
      </main>
    ) : (
      <div className="screen">{card}</div>
    );
  }
}
