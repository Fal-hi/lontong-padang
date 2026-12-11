import type { ReactNode } from 'react';
import { ArrowLeftIcon } from '../../utils/icons';

interface TaskBarProps {
  title: string;
  backLabel: string;
  onBack: () => void;
  trailing?: ReactNode;
}

/** The top bar of a screen with one job: back on the left, the job's name, nothing else. */
export default function TaskBar({ title, backLabel, onBack, trailing }: TaskBarProps) {
  return (
    <header className="taskbar appbar">
      <button type="button" className="taskbar__back" onClick={onBack}>
        <ArrowLeftIcon size={22} aria-hidden="true" />
        <span>{backLabel}</span>
      </button>
      <h1 className="taskbar__title">{title}</h1>
      {trailing ?? <span className="taskbar__spacer" aria-hidden="true" />}
    </header>
  );
}
