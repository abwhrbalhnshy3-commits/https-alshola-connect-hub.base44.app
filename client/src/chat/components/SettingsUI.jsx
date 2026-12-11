import { ArrowRight, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function SettingsHeader({ title, onBack }) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-l from-[#075E54] to-[#128C7E] dark:from-wa-panel2 dark:to-wa-panel2 text-white shadow-md">
      <div className="flex items-center gap-3 px-2 h-14">
        <button
          onClick={onBack || (() => navigate(-1))}
          className="p-2 rounded-full hover:bg-white/10 transition-colors"
          aria-label="رجوع"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-lg">{title}</h1>
      </div>
    </header>
  );
}

export function SettingsGroup({ children, title }) {
  return (
    <div className="mb-4">
      {title && (
        <p className="px-4 pb-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">{title}</p>
      )}
      <div className="bg-white dark:bg-wa-panel2 rounded-2xl mx-3 overflow-hidden divide-y divide-black/5 dark:divide-white/5 shadow-sm">
        {children}
      </div>
    </div>
  );
}

export function SettingsItem({ icon: Icon, label, description, value, onClick, danger = false, right }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3.5 text-right hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors"
    >
      {Icon && (
        <span
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
            danger
              ? 'bg-rose-50 text-rose-500 dark:bg-rose-500/10'
              : 'bg-[#e7f5ea] text-[#128C7E] dark:bg-[#25D366]/10 dark:text-wa-green'
          }`}
        >
          <Icon className="w-[18px] h-[18px]" />
        </span>
      )}
      <span className="flex-1 min-w-0">
        <span className={`block text-[15px] font-medium ${danger ? 'text-rose-500' : 'text-slate-800 dark:text-wa-ink'}`}>
          {label}
        </span>
        {description && (
          <span className="block text-xs text-slate-400 dark:text-slate-500 mt-0.5">{description}</span>
        )}
      </span>
      {value && <span className="text-sm text-slate-400 dark:text-slate-500 shrink-0">{value}</span>}
      {right || (!danger && <ChevronLeft className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />)}
    </button>
  );
}

export function SettingsToggle({ label, description, checked, onChange }) {
  return (
    <div className="w-full flex items-center gap-3 px-4 py-3.5">
      <div className="flex-1 min-w-0">
        <p className="text-[15px] font-medium text-slate-800 dark:text-wa-ink">{label}</p>
        {description && (
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 leading-relaxed">{description}</p>
        )}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
          checked ? 'bg-wa-green' : 'bg-slate-300 dark:bg-slate-600'
        }`}
        aria-pressed={checked}
        aria-label={label}
      >
        <span
          className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${
            checked ? 'right-[22px]' : 'right-0.5'
          }`}
        />
      </button>
    </div>
  );
}
