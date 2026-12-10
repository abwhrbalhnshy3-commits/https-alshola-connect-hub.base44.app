const KEY = 'qurb.server';

export const isNative = () => Boolean(window.Capacitor?.isNativePlatform?.());

export function getServerUrl() {
  const saved = (localStorage.getItem(KEY) || '').trim();
  if (saved) return saved.replace(/\/+$/, '');
  return (import.meta.env.VITE_DEFAULT_SERVER_URL || '').trim().replace(/\/+$/, '');
}

export function saveServerUrl(url) {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (clean) localStorage.setItem(KEY, clean);
  else localStorage.removeItem(KEY);
  return clean;
}
