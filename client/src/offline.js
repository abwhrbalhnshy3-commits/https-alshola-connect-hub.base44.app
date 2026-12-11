// نظام حفظ البيانات محلياً ليعمل التطبيق حتى عند انقطاع الإنترنت.
// - تخزين آخر نسخة من بيانات كل طلب GET في localStorage وإرجاعها عند فشل الشبكة.
// - حفظ بيانات المستخدم الحالي ليفتح التطبيق دون اتصال.
// - صندوق صادر للرسائل التي لم تُرسل بعد، تُرسل تلقائياً عند عودة الاتصال.

const CACHE_PREFIX = 'tawasul-cache:';
const USER_KEY = 'tawasul-user';
const OUTBOX_KEY = 'tawasul-outbox';
// أقصى حجم لنسخة واحدة محفوظة (localStorage محدود ~5MB لكل موقع).
const MAX_ENTRY_LENGTH = 700 * 1024;

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function readCache(key) {
  const raw = safeGet(CACHE_PREFIX + key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeCache(key, data) {
  let text;
  try {
    text = JSON.stringify(data);
  } catch {
    return false;
  }
  if (!text || text.length > MAX_ENTRY_LENGTH) return false;
  return safeSet(CACHE_PREFIX + key, text);
}

export function clearCache() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(CACHE_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    /* ignore */
  }
}

export function readCachedUser() {
  const raw = safeGet(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeCachedUser(user) {
  if (!user) return;
  safeSet(USER_KEY, JSON.stringify(user));
}

export function clearCachedUser() {
  safeRemove(USER_KEY);
}

export function getOutbox() {
  const raw = safeGet(OUTBOX_KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveOutbox(list) {
  safeSet(OUTBOX_KEY, JSON.stringify(list));
}

// إضافة رسالة إلى صندوق الصادر (لم تُرسل بعد بسبب انقطاع الإنترنت).
export function queueOutgoing(item) {
  const list = getOutbox();
  list.push(item);
  saveOutbox(list);
}

export function removeOutgoing(clientId) {
  saveOutbox(getOutbox().filter((item) => item.clientId !== clientId));
}

export function clearOutbox() {
  safeRemove(OUTBOX_KEY);
}
