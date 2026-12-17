/* হিসাব — অফলাইন সাপোর্টের জন্য সার্ভিস ওয়ার্কার।
   শুধু অ্যাপের নিজের ফাইল ও ফন্ট ক্যাশ করে; Google Sheets (script.google.com) এর ডাটা কখনো ক্যাশ করে না। */
const CACHE = 'hisab-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // অ্যাপের পেজ: আগে নেটওয়ার্ক (সবসময় নতুন ভার্সন), নেট না থাকলে ক্যাশ
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  // Google Fonts: ক্যাশ থেকে দ্রুত, পেছনে আপডেট
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(req).then(cached => {
        const network = fetch(req).then(res => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
  }
  // বাকি সব (যেমন Google Apps Script API) সরাসরি নেটওয়ার্কে যায়
});
