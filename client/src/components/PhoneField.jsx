import { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import Sheet from '../chat/components/Sheet';
import { COUNTRIES, detectCountry, findCountry } from '../utils/countries';

// حقل رقم هاتف مع اختيار الدولة ومفتاح الاتصال (جميع دول العالم).
// القيمة: { country: 'YE', dial: '967', number: '770000000' }
export default function PhoneField({ value, onChange, placeholder = 'رقم الهاتف', autoFocus = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const country = findCountry(value?.country) || detectCountry();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, '');
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) => c.name.includes(q) || c.dial.includes(q) || c.code.toLowerCase().includes(q)
    );
  }, [query]);

  const pick = (next) => {
    onChange({ ...value, country: next.code, dial: next.dial });
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="shrink-0 flex items-center gap-1.5 bg-slate-50 border border-transparent focus:border-brand-400 rounded-xl px-3 text-slate-700"
          aria-label="اختيار مفتاح الدولة"
        >
          <span className="text-lg leading-none">{country.flag}</span>
          <span className="text-sm font-semibold" dir="ltr">+{country.dial}</span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        </button>
        <input
          type="tel"
          inputMode="tel"
          dir="ltr"
          autoFocus={autoFocus}
          value={value?.number || ''}
          onChange={(e) => onChange({ ...value, number: e.target.value.replace(/[^\d\s]/g, '') })}
          placeholder={placeholder}
          className="flex-1 min-w-0 bg-slate-50 rounded-xl px-4 py-3 text-slate-800 placeholder-slate-400 outline-none border border-transparent focus:border-brand-400 transition-colors text-left"
        />
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="اختر الدولة">
        <div className="sticky -top-2 bg-white dark:bg-wa-panel2 pb-2">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-white/5 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن دولة أو مفتاح"
              className="flex-1 bg-transparent text-sm text-slate-800 dark:text-wa-ink placeholder-slate-400 outline-none"
            />
          </div>
        </div>
        <div className="divide-y divide-black/5 dark:divide-white/5">
          {list.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => pick(c)}
              className={`w-full flex items-center gap-3 py-2.5 text-right ${
                c.code === country.code ? 'text-[#128C7E] font-semibold' : 'text-slate-700 dark:text-wa-ink'
              }`}
            >
              <span className="text-xl leading-none">{c.flag}</span>
              <span className="flex-1 text-sm truncate">{c.name}</span>
              <span className="text-xs text-slate-400" dir="ltr">+{c.dial}</span>
            </button>
          ))}
          {list.length === 0 && (
            <p className="text-center text-sm text-slate-400 py-6">لا توجد نتائج</p>
          )}
        </div>
      </Sheet>
    </>
  );
}
