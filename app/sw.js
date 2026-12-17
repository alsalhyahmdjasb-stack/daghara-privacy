/* ⚡ كاش نسخة الويب — يملأ build-pwa.ps1 الإصدار وقائمة الملفات تلقائياً (لا تعدّل النسخة المنشورة يدوياً).
   ملفات التطبيق: من الكاش فوراً. كل ما عداها (Firestore، الخرائط، الطقس…) يمر للشبكة كالمعتاد.
   النسخة الجديدة تُحمَّل بهدوء وتنتظر: لا تُفعَّل إلا بضغطة المستخدم أو بعد إغلاق التطبيق، حتى لا تختلط ملفات نسختين. */
const CACHE = 'soqna-pwa-v3-4.4.5-114598a5f5';   // v3 (4.4.5): الواجهة الجديدة — v2: أيقونات «سوقنا» غير الشفافة — ارفع الرقم لإجبار تحديث الكاش
const FILES = ['brand/soqna-logo.png', 'fonts/cairo.css', 'fonts/cairo-arabic.woff2', 'fonts/cairo-latin.woff2', 'icons/soqna-apple-touch-180-v2.png', 'icons/soqna-favicon-32-v2.png', 'icons/soqna-favicon-48-v2.png', 'icons/soqna-icon-192-v2.png', 'icons/soqna-icon-512-v2.png', 'icons/soqna-maskable-512-v2.png', 'img/kunooz.png', 'img/kunooz-s.png', 'img/owner-as.png', 'index.html', 'js/cities.js', 'js/errand.js', 'js/fastpins.js', 'js/qr.js', 'js/stats.js', 'js/store.js', 'js/svc.js', 'js/techs.js', 'js/transport.js', 'lib/firebase-app-compat.js', 'lib/firebase-auth-compat.js', 'lib/firebase-firestore-compat.js', 'lib/leaflet.css', 'lib/leaflet.js', 'manifest.webmanifest', 'pwa.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  /* نحذف كاش نسخنا القديمة فقط: النطاق مشترك مع صفحات أخرى، ومربعات الخريطة لها كاشها الخاص */
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => (n.startsWith('souq-pwa-') || n.startsWith('soqna-pwa-')) && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(r.mode === 'navigate' ? 'index.html' : r, { ignoreSearch: true })).then((hit) => hit || fetch(r)));
});
