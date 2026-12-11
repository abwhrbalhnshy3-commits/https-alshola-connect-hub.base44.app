import { avatarGradient, initials } from '../utils';

const SIZES = {
  xs: 'w-8 h-8 text-xs',
  sm: 'w-10 h-10 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-16 h-16 text-xl',
  xl: 'w-24 h-24 text-4xl',
};

export default function Avatar({ name, emoji, size = 'md', online = false, className = '' }) {
  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        className={`${SIZES[size]} rounded-full flex items-center justify-center font-bold text-white ${
          emoji ? 'bg-gradient-to-br from-teal-600 to-emerald-800' : avatarGradient(name)
        }`}
      >
        {emoji || initials(name)}
      </div>
      {online && (
        <span className="absolute bottom-0 left-0 w-3 h-3 bg-wa-green border-2 border-white dark:border-wa-panel rounded-full" />
      )}
    </div>
  );
}
