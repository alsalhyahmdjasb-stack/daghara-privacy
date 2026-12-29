/* ⚡ كاش نسخة الويب — يملأ build-pwa.ps1 الإصدار وقائمة الملفات تلقائياً (لا تعدّل النسخة المنشورة يدوياً).
   ١) ملفات التطبيق (FILES): من الكاش فوراً. رقم الكاش = بصمة المحتوى، فالتحديث نفسه «stale-while-revalidate» على مستوى النسخة:
      تُعرض المحفوظة فوراً، والجديدة تُحمَّل بهدوء وتنتظر، ولا تُفعَّل إلا بضغطة المستخدم أو بعد إغلاق التطبيق (لا تختلط ملفات نسختين).
   ٢) ملفات أخرى من نفس الموقع ليست في القائمة: stale-while-revalidate حقيقي (المحفوظ فوراً + تحديث بالخلفية)، بحد 60 ملفاً.
   ٣) 🗺️ 4.4.6 مربعات OpenStreetMap فقط: كاش محدود (400 مربع ≈ 8MB) لمدة 7 أيام حسب سياسة OSM (يحفظ ما شاهده المستخدم فقط، بلا تنزيل مسبق).
      صور Esri لا تُحفظ هنا (شروطها)، وFirestore والطقس… تمر للشبكة كالمعتاد. */
const CACHE = 'soqna-pwa-v5-4.4.6.2-0bdb72e7ca';   // v5 (4.4.6.1): صوت أحمد وموثوقية المسار — v4 (4.4.6): التدوير والملاحة — v3 (4.4.5): الواجهة الجديدة — ارفع الرقم لإجبار تحديث الكاش
const RT = 'soqna-rt-v1', TILES = 'soqna-tiles-osm-v1', TILE_MAX = 400, TILE_AGE = 7 * 864e5, RT_MAX = 60;
const FILES = ['brand/soqna-logo.png', 'fonts/cairo.css', 'fonts/cairo-arabic.woff2', 'fonts/cairo-latin.woff2', 'icons/soqna-apple-touch-180-v2.png', 'icons/soqna-favicon-32-v2.png', 'icons/soqna-favicon-48-v2.png', 'icons/soqna-icon-192-v2.png', 'icons/soqna-icon-512-v2.png', 'icons/soqna-maskable-512-v2.png', 'img/kunooz.png', 'img/kunooz-s.png', 'img/owner-as.png', 'index.html', 'js/admin.js', 'js/cities.js', 'js/errand.js', 'js/fastpins.js', 'js/nav.js', 'js/qr.js', 'js/stats.js', 'js/store.js', 'js/svc.js', 'js/techs.js', 'js/transport.js', 'lib/firebase-app-compat.js', 'lib/firebase-auth-compat.js', 'lib/firebase-firestore-compat.js', 'lib/leaflet.css', 'lib/leaflet.js', 'lib/leaflet-rotate.js', 'manifest.webmanifest', 'pwa.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  /* نحذف كاش نسخنا القديمة فقط: النطاق مشترك مع صفحات أخرى، ومربعات الخريطة لها كاشها الخاص */
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => (n.startsWith('souq-pwa-') || n.startsWith('soqna-pwa-')) && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });

/* حذف الأقدم حتى يبقى max عنصراً (بهدوء، بعد الرد) */
function trim(name, max) { return caches.open(name).then((c) => c.keys().then((k) => Promise.all(k.slice(0, Math.max(0, k.length - max)).map((r) => c.delete(r))))).catch(() => {}); }

function tile(e) {
  const r = e.request;
  e.respondWith(caches.open(TILES).then((c) => c.match(r).then((hit) => {
    const at = hit ? +hit.headers.get('x-sw-at') || 0 : 0;
    if (hit && Date.now() - at < TILE_AGE) return hit;
    return fetch(r).then((res) => {
      if (res && res.ok && res.type !== 'opaque') {
        res.clone().blob().then((b) => {
          const h = new Headers(res.headers); h.set('x-sw-at', String(Date.now()));
          return c.put(r, new Response(b, { status: res.status, statusText: res.statusText, headers: h }));
        }).then(() => trim(TILES, TILE_MAX)).catch(() => {});
      }
      return res;
    }).catch(() => hit || Response.error());   /* بدون إنترنت: المربع القديم أفضل من الفراغ */
  })));
}

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.hostname === 'tile.openstreetmap.org') return tile(e);
  if (u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(r.mode === 'navigate' ? 'index.html' : r, { ignoreSearch: true })).then((hit) => {
    if (hit) return hit;
    /* ليس من ملفات التطبيق: stale-while-revalidate */
    return caches.open(RT).then((c) => c.match(r).then((old) => {
      const net = fetch(r).then((res) => { if (res && res.ok && res.type === 'basic') c.put(r, res.clone()).then(() => trim(RT, RT_MAX)).catch(() => {}); return res; });
      if (old) { e.waitUntil(net.catch(() => {})); return old; }
      return net;
    }));
  }));
});
