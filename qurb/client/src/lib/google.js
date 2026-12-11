let loading = null;

// تحميل مكتبة تسجيل الدخول بجوجل مرة واحدة فقط
export function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (loading) return loading;

  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error('تعذّر تحميل خدمة جوجل'));
    };
    document.head.appendChild(script);
  });

  return loading;
}
