import axios from 'axios';

const api = axios.create({
  // الويب يستخدم نفس الأصل (/api)، وتطبيق أندرويد يحتاج رابط الخادم الكامل.
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
