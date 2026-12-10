export default function LogoMark({ size = 48, className = '' }) {
  return (
    <div
      className={`relative grid shrink-0 place-items-center rounded-[30%] bg-gradient-to-br from-emerald-300 via-qurb to-teal-600 text-ink-950 shadow-glow ring-1 ring-white/20 ${className}`}
      style={{ width: size, height: size }}
    >
      <span className="font-extrabold leading-none" style={{ fontSize: size * 0.5 }}>
        ق
      </span>
      <span
        className="absolute rounded-full bg-ink-950/80"
        style={{ width: size * 0.14, height: size * 0.14, bottom: size * 0.14, left: size * 0.14 }}
      />
    </div>
  );
}
