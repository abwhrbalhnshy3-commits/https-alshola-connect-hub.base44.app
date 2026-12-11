// قراءة أرقام جهات الاتصال من هاتف المستخدم.
// - في تطبيق أندرويد: عبر إضافة Capacitor Contacts (بإذن المستخدم).
// - في متصفح أندرويد المدعوم: عبر منتقي جهات الاتصال (Contact Picker API).
// - غير ذلك: يُعاد null ليعرض التطبيق إدخال الأرقام يدوياً.

export function deviceContactsSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.Capacitor?.isNativePlatform?.() || navigator.contacts?.select);
}

export function contactsUnavailableError() {
  const err = new Error('unsupported');
  err.code = 'UNSUPPORTED';
  return err;
}

export async function readDeviceContacts() {
  // 1) تطبيق أندرويد (Capacitor)
  if (window.Capacitor?.isNativePlatform?.()) {
    const { Contacts } = await import('@capacitor-community/contacts');
    const permission = await Contacts.requestPermissions();
    if (permission.contacts !== 'granted') {
      const err = new Error('permission');
      err.code = 'PERMISSION';
      throw err;
    }
    const result = await Contacts.getContacts({ projection: { name: true, phones: true } });
    const phones = [];
    for (const contact of result.contacts || []) {
      for (const phone of contact.phones || []) {
        if (phone.number) phones.push(phone.number);
      }
    }
    return phones;
  }

  // 2) متصفح يدعم منتقي جهات الاتصال
  if (navigator.contacts?.select) {
    const picked = await navigator.contacts.select(['tel'], { multiple: true });
    const phones = [];
    for (const item of picked || []) {
      for (const tel of item.tel || []) phones.push(tel);
    }
    return phones;
  }

  throw contactsUnavailableError();
}
