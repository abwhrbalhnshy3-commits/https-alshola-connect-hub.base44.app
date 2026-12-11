import axios from 'axios';
import { readCache, writeCache } from './offline';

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

// هل فشل الطلب بسبب انقطاع الشبكة (لا يوجد رد من الخادم)؟
export function isNetworkError(err) {
  return Boolean(err) && !err.response;
}

function cacheKey(config) {
  const params = config.params ? JSON.stringify(config.params) : '';
  return `${config.baseURL || ''}|${config.method || 'get'}|${config.url}|${params}`;
}

// حفظ بيانات كل طلب GET ناجح محلياً، وإرجاع آخر نسخة محفوظة عند انقطاع الإنترنت.
api.interceptors.response.use(
  (response) => {
    const { config, data } = response;
    if ((config?.method || 'get') === 'get' && response.status === 200) {
      let snapshot = data;
      // نكتفي بآخر 40 رسالة لكل محادثة حتى لا يمتلئ التخزين المحلي.
      if (snapshot && Array.isArray(snapshot.messages) && snapshot.messages.length > 40) {
        snapshot = { ...snapshot, messages: snapshot.messages.slice(-40) };
      }
      writeCache(cacheKey(config), snapshot);
    }
    return response;
  },
  (error) => {
    const config = error?.config;
    if (config && !error.response && (config.method || 'get') === 'get') {
      const cached = readCache(cacheKey(config));
      if (cached !== null) {
        return Promise.resolve({
          data: cached,
          status: 200,
          statusText: 'OK (offline)',
          headers: {},
          config,
          request: {},
          fromCache: true,
        });
      }
    }
    return Promise.reject(error);
  }
);

export default api;
