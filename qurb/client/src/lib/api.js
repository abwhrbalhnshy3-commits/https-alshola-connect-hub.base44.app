import { getServerUrl } from './config';

export async function api(path, { method = 'GET', body, token } = {}) {
  let response;

  try {
    response = await fetch(`${getServerUrl()}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new Error('تعذّر الاتصال بالخادم، تحقّق من اتصالك بالشبكة');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'حدث خطأ غير متوقع');
  return data;
}
