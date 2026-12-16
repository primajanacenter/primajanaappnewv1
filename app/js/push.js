/** push.js: daftarkan perangkat untuk notifikasi push (Firebase Cloud Messaging). */
import { api } from '/assets/pj/pj.js';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';

/** silent=true: jangan minta izin, hanya perbarui token bila izin sudah diberikan. */
export async function enablePush(silent = false) {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) throw new Error('Browser ini belum mendukung notifikasi push.');
  const cfg = await api('getPushConfig', {});
  if (!cfg || !cfg.apiKey || !cfg.vapidKey) throw new Error('Notifikasi push belum diaktifkan admin (FIREBASE_WEB_CONFIG belum diisi).');
  if (Notification.permission !== 'granted') {
    if (silent) return false;
    const p = await Notification.requestPermission();
    if (p !== 'granted') throw new Error('Izin notifikasi ditolak. Aktifkan lewat pengaturan browser.');
  }
  const [{ initializeApp }, { getMessaging, getToken }] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-messaging.js')]);
  const app = initializeApp(cfg, 'pj');
  const reg = await navigator.serviceWorker.register('/sw.js');
  const token = await getToken(getMessaging(app), { vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg });
  if (!token) throw new Error('Gagal mendapatkan token perangkat.');
  await api('savePushToken', { token, ua: navigator.userAgent.slice(0, 180) });
  return true;
}
