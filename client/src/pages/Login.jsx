import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Server } from 'lucide-react';
import api, { apiErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import ServerSettings from '../components/ServerSettings';
import PhoneField from '../components/PhoneField';
import { detectCountry, toFullPhone } from '../utils/countries';

export default function Login() {
  const [mode, setMode] = useState('phone');
  const [phone, setPhone] = useState(() => {
    const country = detectCountry();
    return { country: country.code, dial: country.dial, number: '' };
  });
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const identifier = mode === 'phone' ? toFullPhone(phone.dial, phone.number) : email.trim();
    if (!identifier) {
      setError(mode === 'phone' ? 'أدخل رقم هاتفك أولاً' : 'أدخل بريدك الإلكتروني أولاً');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { identifier, password });
      login(res.data.token, res.data.user);
      navigate('/chats');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#e7f5ea] via-slate-100 to-emerald-50 px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <img src="/icons/icon-192.png" alt="تواصل شات" className="w-20 h-20 rounded-2xl shadow-lg mb-3" />
          <h1 className="text-2xl font-bold text-slate-800">تواصل شات</h1>
          <p className="text-slate-500 text-sm mt-1">سجّل الدخول لمتابعة محادثاتك</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-lg p-6 space-y-4">
          {error && (
            <div className="bg-rose-50 text-rose-600 text-sm rounded-xl px-4 py-3">{error}</div>
          )}

          <div className="grid grid-cols-2 gap-1 bg-slate-100 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setMode('phone')}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                mode === 'phone' ? 'bg-white text-[#128C7E] shadow-sm' : 'text-slate-500'
              }`}
            >
              رقم الهاتف
            </button>
            <button
              type="button"
              onClick={() => setMode('email')}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                mode === 'email' ? 'bg-white text-[#128C7E] shadow-sm' : 'text-slate-500'
              }`}
            >
              البريد الإلكتروني
            </button>
          </div>

          {mode === 'phone' ? (
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">رقم الهاتف</label>
              <PhoneField value={phone} onChange={setPhone} placeholder="7XXXXXXXX" />
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">البريد الإلكتروني</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@email.com"
                autoComplete="email"
                className="w-full bg-slate-50 rounded-xl px-4 py-3 text-slate-800 placeholder-slate-400 outline-none border border-transparent focus:border-brand-400 transition-colors"
                required={mode === 'email'}
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">كلمة المرور</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              className="w-full bg-slate-50 rounded-xl px-4 py-3 text-slate-800 placeholder-slate-400 outline-none border border-transparent focus:border-brand-400 transition-colors"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#128C7E] text-white rounded-xl py-3 font-semibold hover:bg-[#075E54] disabled:opacity-50 transition-colors"
          >
            {loading ? 'جارٍ الدخول...' : 'تسجيل الدخول'}
          </button>
        </form>

        <p className="text-center text-slate-500 text-sm mt-6">
          ليس لديك حساب؟{' '}
          <Link to="/register" className="text-[#128C7E] font-semibold hover:underline">
            إنشاء حساب
          </Link>
        </p>

        <button
          onClick={() => setServerOpen(true)}
          className="mx-auto mt-4 flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#128C7E] transition-colors"
        >
          <Server className="w-3.5 h-3.5" />
          إعدادات الخادم
        </button>
      </div>

      <ServerSettings open={serverOpen} onClose={() => setServerOpen(false)} />
    </div>
  );
}
