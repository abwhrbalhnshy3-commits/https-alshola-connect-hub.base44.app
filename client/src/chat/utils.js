const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export function formatTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const suffix = hours < 12 ? 'ص' : 'م';
  const h12 = hours % 12 || 12;
  return `${h12}:${minutes} ${suffix}`;
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function dayDiff(date) {
  const today = startOfDay(new Date());
  const target = startOfDay(date);
  return Math.round((today - target) / (24 * 60 * 60 * 1000));
}

export function formatChatTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const diff = dayDiff(date);
  if (diff <= 0) return formatTime(date);
  if (diff === 1) return 'أمس';
  if (diff < 7) return DAY_NAMES[date.getDay()];
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}

export function dayLabel(dateStr) {
  const date = new Date(dateStr);
  const diff = dayDiff(date);
  if (diff <= 0) return 'اليوم';
  if (diff === 1) return 'أمس';
  if (diff < 7) return DAY_NAMES[date.getDay()];
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function isOnline(lastSeen) {
  if (!lastSeen) return false;
  return Date.now() - new Date(lastSeen).getTime() < 2 * 60 * 1000;
}

export function lastSeenText(lastSeen) {
  if (!lastSeen) return 'آخر ظهور غير متاح';
  if (isOnline(lastSeen)) return 'متصل الآن';
  const diff = Math.floor((Date.now() - new Date(lastSeen).getTime()) / 60000);
  if (diff < 60) return `آخر ظهور قبل ${diff} دقيقة`;
  if (diff < 60 * 24) return `آخر ظهور قبل ${Math.floor(diff / 60)} ساعة`;
  return `آخر ظهور ${formatChatTime(lastSeen)}`;
}

export function initials(name) {
  return name ? name.trim().charAt(0) : '؟';
}

const GRADIENTS = [
  'bg-gradient-to-br from-emerald-500 to-teal-700',
  'bg-gradient-to-br from-sky-500 to-indigo-600',
  'bg-gradient-to-br from-rose-500 to-pink-600',
  'bg-gradient-to-br from-amber-500 to-orange-600',
  'bg-gradient-to-br from-violet-500 to-purple-700',
  'bg-gradient-to-br from-cyan-500 to-blue-600',
  'bg-gradient-to-br from-lime-500 to-green-700',
  'bg-gradient-to-br from-fuchsia-500 to-rose-600',
];

export function avatarGradient(name) {
  if (!name) return GRADIENTS[0];
  return GRADIENTS[name.charCodeAt(0) % GRADIENTS.length];
}

export function formatDuration(totalSeconds) {
  const seconds = Math.max(0, parseInt(totalSeconds) || 0);
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function previewText(message) {
  if (!message) return 'ابدأ المحادثة الآن';
  if (message.type === 'image') return '📷 صورة';
  if (message.type === 'audio') return '🎤 رسالة صوتية';
  return message.content;
}

export function totalUnread(conversations) {
  return conversations.reduce((sum, c) => sum + (c.unread || 0), 0);
}

export function fileToDataUrl(file, maxSize = 1280, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    image.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    image.src = objectUrl;
  });
}
