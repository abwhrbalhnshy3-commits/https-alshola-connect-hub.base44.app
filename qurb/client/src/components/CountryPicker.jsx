import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { COUNTRIES, findCountry } from '../lib/countries';

export default function CountryPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = findCountry(value);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const list = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return COUNTRIES;
    return COUNTRIES.filter(
      (country) => country.name.includes(term) || country.dial.includes(term) || country.code.toLowerCase().includes(term)
    );
  }, [query]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="مفتاح الدولة"
        className="flex h-[52px] shrink-0 items-center gap-1.5 rounded-2xl border border-white/5 bg-ink-850 px-3 text-[15px] font-semibold text-slate-200 transition active:scale-[0.98]"
      >
        <span className="text-lg leading-none">{current.flag}</span>
        <span className="tabular-nums" dir="ltr">
          +{current.dial}
        </span>
        <ChevronDown size={14} className="text-slate-500" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            className="flex max-h-[80dvh] w-full max-w-[480px] flex-col rounded-t-3xl border-t border-white/10 bg-ink-900 p-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold">اختر الدولة</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-ink-800 p-1.5 text-slate-400" aria-label="إغلاق">
                <X size={16} />
              </button>
            </div>

            <div className="relative mt-3">
              <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                className="field py-3 pr-10 text-sm"
                placeholder="ابحث عن الدولة أو المفتاح"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoFocus
              />
            </div>

            <div className="mt-2 -mx-1 flex-1 overflow-y-auto px-1">
              {list.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => {
                    onChange(country.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right transition ${
                    country.code === current.code ? 'bg-qurb/15 text-qurb-soft' : 'text-slate-200 active:bg-ink-800'
                  }`}
                >
                  <span className="text-xl leading-none">{country.flag}</span>
                  <span className="flex-1 text-sm font-semibold">{country.name}</span>
                  <span className="text-sm tabular-nums text-slate-400" dir="ltr">
                    +{country.dial}
                  </span>
                </button>
              ))}
              {list.length === 0 && <p className="py-6 text-center text-sm text-slate-500">لا توجد نتائج</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
