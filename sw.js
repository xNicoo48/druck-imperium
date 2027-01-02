// Offline spielen: eigene Dateien zuerst aus dem Netz (damit Neues ankommt), Bibliotheken und Modelle zuerst aus dem Speicher.
const LAGER = 'druck-imperium-1';
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.159.0/';
const EIGEN = ['./', 'style.css', 'sim.js', 'modelle/spielfigur.js', 'scene.js', 'umwelt.js', 'musik.js', 'klang.js', 'konto.js', 'ui.js', 'maschinen.js', 'code/druckerei.js', 'code/three-global.js', 'manifest.webmanifest', 'symbol/192.png', 'modelle/fdm_drucker_leicht.glb', 'modelle/resin_drucker_leicht.glb', 'modelle/roboterarm_leicht.glb'];
const FREMD = ['build/three.min.js', 'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/utils/BufferGeometryUtils.js', 'examples/jsm/environments/RoomEnvironment.js'].map(x => CDN + x);
self.addEventListener('install', e => { e.waitUntil(caches.open(LAGER).then(c => c.addAll([...EIGEN, ...FREMD])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('druck-imperium-') && k !== LAGER).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const eigen = u.origin === location.origin, fest = u.href.startsWith(CDN) || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) || (eigen && u.pathname.endsWith('.glb'));
  if (!eigen && !fest) return;
  e.respondWith((async () => {
    const c = await caches.open(LAGER), da = await c.match(e.request, { ignoreSearch: eigen });
    if (fest && da) return da;
    try { const r = await fetch(e.request); if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }
    catch (f) { if (da) return da; throw f; }
  })());
});
