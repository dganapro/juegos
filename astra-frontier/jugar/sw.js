// SIN CONEXIÓN: guarda el juego completo, comprueba cada archivo y lo sirve desde el equipo.
// La lista está en precache.js; se genera con `npm run precache` antes de publicar.
importScripts('precache.js');
const { version, files, bytes } = self.PRECACHE;
const NAME = `astra-${version}`;
const INDEX = '__indice';

const hash = async (buf) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
const tell = async (msg) => {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
};

// lo que no cambió respecto a la versión anterior se copia sin volver a descargarlo
async function previous() {
  const known = new Map();
  for (const name of await caches.keys()) {
    if (!name.startsWith('astra-')) continue;
    const c = await caches.open(name),
      idx = await c.match(INDEX);
    if (idx) for (const [path, h] of await idx.json()) known.set(h, [c, path]);
  }
  return known;
}
async function fetchFile(path, h) {
  for (const mode of ['default', 'reload']) {
    const r = await fetch(path, { cache: mode });
    if (!r.ok) continue;
    const buf = await r.arrayBuffer();
    if ((await hash(buf)) === h) return new Response(buf, { headers: { 'content-type': r.headers.get('content-type') || '' } });
  }
  throw new Error(`No coincide: ${path}`);
}
async function download() {
  const cache = await caches.open(NAME),
    known = await previous(),
    queue = [...files];
  let done = 0,
    told = 0;
  const work = async () => {
    for (let f; (f = queue.shift()); ) {
      const [path, h, size] = f,
        old = known.get(h);
      // lo ya guardado en un intento anterior también se verifica
      const have = await cache.match(path);
      if (!have || (await hash(await have.arrayBuffer())) !== h)
        await cache.put(path, (old && (await old[0].match(old[1]))) || (await fetchFile(path, h)));
      done += size;
      if (done - told > bytes / 50) {
        told = done;
        tell({ tipo: 'progreso', hecho: done / bytes });
      }
    }
  };
  try {
    await Promise.all([work(), work(), work(), work()]);
  } catch (e) {
    queue.length = 0;
    await tell({ tipo: 'error' });
    throw e;
  }
  // el índice se escribe al final: su presencia significa «completo»
  await cache.put(INDEX, new Response(JSON.stringify(files.map(([path, h]) => [path, h]))));
}

self.addEventListener('install', (e) => e.waitUntil(download()));
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const n of await caches.keys()) if (n.startsWith('astra-') && n !== NAME) await caches.delete(n);
      await self.clients.claim();
      await tell({ tipo: 'listo' });
    })(),
  ),
);
self.addEventListener('message', (e) => e.data === 'activar' && self.skipWaiting());
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url),
    base = new URL('./', self.location).pathname;
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(base)) return;
  const path = u.pathname.slice(base.length) || 'index.html';
  e.respondWith(
    caches
      .open(NAME)
      .then((c) => c.match(path))
      .then((r) => r || fetch(e.request)),
  );
});
