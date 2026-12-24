/* ===== سرویس‌ورکر برنامهٔ مدیریت عملکرد عملیات — نسخهٔ WZ42 / v4.1.92 =====
   استراتژی: «شبکه اول» برای باز شدن صفحه ⇒ هر بار که اپ باز می‌شود،
   اول آخرین نسخهٔ سرور می‌آید و فقط وقتی اینترنت نبود نسخهٔ کش‌شده نمایش داده می‌شود.
   (به‌روزرسانی خودکار — دیگر لازم نیست فایل دستی عوض شود تا نسخهٔ جدید دیده شود) */
const BUILD_ID = 'ops-wz42-v4.1.92';
const CACHE = 'bazdid-' + BUILD_ID; /* پیشوند bazdid قدیمی می‌ماند تا کش‌های نسخهٔ ۵۲ پاک شوند */
const APP_SHELL = [
  './',
  './index.html',
  './stage-07-ops-test-54-WZ42.html',
  './manifest.webmanifest',
  './icon-a-192.png?v=a1',
  './icon-a-512.png?v=a1',
  './icon-a-maskable-512.png?v=a1'
];
const OFFICE_LIBS = [
  './lib-xlsx-style-1.2.0.js',
  './lib-pptxgen-3.12.0.js',
  './lib-docx-8.5.0.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(APP_SHELL).catch(() => null))
      .then(() => Promise.all(OFFICE_LIBS.map((u) => caches.open(CACHE).then((c) => c.add(u).catch(() => null)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bazdid-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const NET_TIMEOUT = 4500; /* حداکثر صبر برای پاسخ شبکه؛ بعد از آن از کش */

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* Supabase/CDN هرگز کش نمی‌شود */
  if (url.pathname.endsWith('/sw.js')) return; /* خودِ سرویس‌ورکر همیشه تازه */

  if (req.mode === 'navigate') {
    /* باز شدن صفحه: شبکه اول (روزرسانی خودکار) ← کش (آفلاین) */
    event.respondWith(
      Promise.race([
        fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
          }
          return res;
        }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), NET_TIMEOUT))
      ]).catch(() =>
        caches.match(req).then((r) => r || caches.match('./index.html'))
      )
    );
    return;
  }

  /* بقیهٔ دارایی‌های هم‌مبدأ (آیکون، کتابخانه‌ها، manifest): اول کش، بعد شبکه؛ کش با پاسخ سالم تازه می‌شود */
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});
