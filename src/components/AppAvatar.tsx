import type { User } from '../types';

interface AppAvatarProps {
  user: User | null;
  size?: 'sm' | 'md' | 'lg';
}

const sizeMap = { sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-lg' };

export default function AppAvatar({ user, size = 'md' }: AppAvatarProps) {
  const initials = user?.fullName
    ?.split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) ?? '??';

  return (
    <span
      aria-hidden="true"
      className={`${sizeMap[size]} rounded-full bg-accent-soft text-ink font-medium flex items-center justify-center shrink-0`}
    >
      {initials}
    </span>
  );
}
