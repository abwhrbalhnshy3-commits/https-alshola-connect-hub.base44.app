import axios from 'axios';

// الرابط الافتراضي: يُضبط وقت بناء التطبيق (VITE_API_URL)، وفي الويب يستخدم نفس الأصل.
export const DEFAULT_API_URL = import.meta.env.VITE_API_URL || '/api';
const STORAGE_KEY = 'tawasul-api-url';

// يقبل "https://host" أو "https://host/api" ويوحّدها إلى ".../api"
export function normalizeApiUrl(value) {
  let url = (value || '').trim().replace(/\/+$/, '');
  if (!url) return '';
  if (/^https?:\/\//i.test(url) && !/\/api$/i.test(url)) url = `${url}/api`;
  return url;
}

export function getApiBase() {
  // الرابط المدمج قد يأتي بدون /api (مثل https://server) فنسوّيه قبل الاستخدام.
  return normalizeApiUrl(localStorage.getItem(STORAGE_KEY)) || normalizeApiUrl(DEFAULT_API_URL) || '/api';
}

const api = axios.create({
  baseURL: getApiBase(),
  timeout: 15000,
});

export function setApiBase(url) {
  const clean = normalizeApiUrl(url);
  if (!clean || clean === normalizeApiUrl(DEFAULT_API_URL)) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, clean);
  }
  api.defaults.baseURL = getApiBase();
  return api.defaults.baseURL;
}

// رسالة خطأ واضحة للمستخدم بدل "حدث خطأ" عند انقطاع الاتصال بالخادم.
export function apiErrorMessage(err, fallback = 'حدث خطأ') {
  const serverError = err?.response?.data?.error;
  if (serverError) return serverError;
  if (err?.code === 'ECONNABORTED') return 'انتهت مهلة الاتصال بالخادم، حاول مرة أخرى';
  if (!err?.response) return 'تعذر الاتصال بالخادم — تحقق من الإنترنت أو من رابط الخادم في الإعدادات';
  if (err.response.status === 401) return 'انتهت الجلسة، سجّل الدخول من جديد';
  return fallback;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
