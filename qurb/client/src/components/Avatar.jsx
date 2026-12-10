export default function Avatar({ user, size = 48, online = false, className = '' }) {
  const initial = (user?.name || '؟').trim().charAt(0);
  const color = user?.color || '#2DD4BF';

  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }}>
      <div
        className="grid h-full w-full place-items-center rounded-full font-bold text-ink-950"
        style={{ background: `linear-gradient(140deg, ${color}, ${color}b3)` }}
      >
        <span style={{ fontSize: size * 0.4 }}>{initial}</span>
      </div>
      {online && (
        <span
          className="absolute rounded-full border-2 border-ink-900 bg-emerald-400"
          style={{ width: size * 0.28, height: size * 0.28, bottom: 0, left: 0 }}
        />
      )}
    </div>
  );
}
