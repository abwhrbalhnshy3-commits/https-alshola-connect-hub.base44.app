import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api, { apiErrorMessage } from '../api';
import { useAuth } from '../context/AuthContext';
import PhoneField from '../components/PhoneField';
import { detectCountry, toFullPhone } from '../utils/countries';

export default function Register() {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState(() => {
    const country = detectCountry();
    return { country: country.code, dial: country.dial, number: '' };
  });
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const fullPhone = toFullPhone(phone.dial, phone.number);
    if (!fullPhone || fullPhone.replace(/\D/g, '').length < 8) {
      setError('أدخل رقم هاتف صحيح مع مفتاح الدولة');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        name: name.trim(),
        username: username.trim(),
        email: email.trim(),
        phone: fullPhone,
        password,
      });
      login(res.data.token, res.data.user);
      navigate('/chats');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#e7f5ea] via-slate-100 to-emerald-50 px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <img src="/icons/icon-192.png" alt="تواصل شات" className="w-20 h-20 rounded-2xl shadow-lg mb-3" />
          <h1 className="text-2xl font-bold text-slate-800">إنشاء حساب جديد</h1>
          <p className="text-slate-500 text-sm mt-1">انضم إلى تواصل شات اليوم</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-lg p-6 space-y-4">
          {error && (
            <div className="bg-rose-50 text-rose-600 text-sm rounded-xl px-4 py-3">{error}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">الاسم</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اسمك الكامل"
              className="w-full bg-slate-50 rounded-xl px-4 py-3 text-slate-800 placeholder-slate-400 outline-none border border-transparent focus:border-brand-400 transition-colors"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">اسم المستخدم</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              className="w-full bg-slate-50 rounded-xl px-4 py-3 text-slate-800 placeholder-slate-400 outline-none border border-transparent focus:border-brand-400 transition-colors"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">رقم الهاتف</label>
            <PhoneField value={phone} onChange={setPhone} placeholder="7XXXXXXXX" />
            <p className="text-[11px] text-slate-400 mt-1.5">اختر مفتاح دولتك ثم اكتب الرقم — ستستخدمه لتسجيل الدخول.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">البريد الإلكتروني</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@email.com"
              className="w-full bg-slate-50 rounded-xl px-4 py-3 text-slate-800 placeholder-slate-400 outline-none border border-transparent focus:border-brand-400 transition-colors"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">كلمة المرور</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-slate-50 rounded-xl px-4 py-3 text-slate-800 placeholder-slate-400 outline-none border border-transparent focus:border-brand-400 transition-colors"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#128C7E] text-white rounded-xl py-3 font-semibold hover:bg-[#075E54] disabled:opacity-50 transition-colors"
          >
            {loading ? 'جارٍ الإنشاء...' : 'إنشاء الحساب'}
          </button>
        </form>

        <p className="text-center text-slate-500 text-sm mt-6">
          لديك حساب بالفعل؟{' '}
          <Link to="/login" className="text-[#128C7E] font-semibold hover:underline">
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </div>
  );
}
