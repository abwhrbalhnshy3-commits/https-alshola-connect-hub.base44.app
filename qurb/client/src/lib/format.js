const two = (value) => String(value).padStart(2, '0');

export function timeShort(value) {
  const date = new Date(value);
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
}

export function listTime(value) {
  if (!value) return '';
  const date = new Date(value);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) return timeShort(value);

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'أمس';

  return date.toLocaleDateString('ar', { day: 'numeric', month: 'short', numberingSystem: 'latn' });
}

export function timeAgo(value) {
  if (!value) return '';
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `قبل ${minutes} د`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `قبل ${hours} س`;
  return `قبل ${Math.floor(hours / 24)} ي`;
}

export function presenceText(lastSeen, isOnline) {
  if (isOnline) return 'متصل الآن';
  if (!lastSeen) return 'غير متصل';
  return `آخر ظهور ${listTime(lastSeen)}`;
}
