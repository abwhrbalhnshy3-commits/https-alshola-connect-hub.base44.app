import { useState } from 'react';
import axios from 'axios';
import { CheckCircle2, Loader2, Server, X } from 'lucide-react';
import { DEFAULT_API_URL, getApiBase, normalizeApiUrl, setApiBase } from '../api';

/**
 * إعدادات الخادم: تسمح بتغيير عنوان الـ API داخل التطبيق المثبّت
 * دون الحاجة إلى إعادة بناء ملف التثبيت عندما يتغيّر عنوان الخادم.
 */
export default function ServerSettings({ open, onClose }) {
  const [url, setUrl] = useState(getApiBase());
  const [status, setStatus] = useState(null); // 'ok' | 'error'
  const [checking, setChecking] = useState(false);

  if (!open) return null;

  const testConnection = async () => {
    setChecking(true);
    setStatus(null);
    try {
      const base = normalizeApiUrl(url);
      const res = await axios.get(`${base}/health`, { timeout: 8000 });
      setStatus(res.data?.status === 'ok' ? 'ok' : 'error');
    } catch {
      setStatus('error');
    } finally {
      setChecking(false);
    }
  };

  const save = () => {
    setApiBase(url);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <Server className="w-5 h-5 text-[#128C7E]" />
            إعدادات الخادم
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400" aria-label="إغلاق">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          ضع رابط خادم التطبيق الذي تعمل عليه المحادثات. اتركه فارغاً لاستخدام الرابط الافتراضي المدمج.
        </p>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-600">رابط الخادم</label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/api"
            dir="ltr"
            className="w-full bg-slate-50 rounded-xl px-4 py-3 text-slate-800 placeholder-slate-400 outline-none border border-transparent focus:border-brand-400 transition-colors text-left"
          />
          <p className="text-[11px] text-slate-400 break-all" dir="ltr">
            {normalizeApiUrl(DEFAULT_API_URL) || '/api'}
          </p>
        </div>

        {status === 'ok' && (
          <div className="flex items-center gap-2 text-sm text-emerald-600 bg-emerald-50 rounded-xl px-3 py-2">
            <CheckCircle2 className="w-4 h-4" />
            الاتصال بالخادم يعمل بنجاح
          </div>
        )}
        {status === 'error' && (
          <div className="text-sm text-rose-600 bg-rose-50 rounded-xl px-3 py-2">
            لا يمكن الوصول إلى هذا الخادم، تحقق من الرابط
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={testConnection}
            disabled={checking}
            className="flex-1 rounded-xl py-2.5 text-sm font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {checking && <Loader2 className="w-4 h-4 animate-spin" />}
            اختبار الاتصال
          </button>
          <button
            onClick={save}
            className="flex-1 rounded-xl py-2.5 text-sm font-semibold bg-[#128C7E] text-white hover:bg-[#075E54]"
          >
            حفظ
          </button>
        </div>
      </div>
    </div>
  );
}
