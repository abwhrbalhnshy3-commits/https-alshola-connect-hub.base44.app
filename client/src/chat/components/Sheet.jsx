export default function Sheet({ open, onClose, title, children }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45 fade-anim" onClick={onClose} />
      <div className="relative w-full max-w-[480px] bg-white dark:bg-wa-panel2 rounded-t-3xl sheet-anim max-h-[85dvh] overflow-y-auto">
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mt-2.5" />
        {title && (
          <h3 className="text-center font-bold text-slate-800 dark:text-wa-ink pt-3 pb-1 px-4">{title}</h3>
        )}
        <div className="px-4 pb-6 pt-2">{children}</div>
      </div>
    </div>
  );
}
