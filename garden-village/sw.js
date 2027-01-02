// 무럭무럭 텃밭마을 오프라인 도우미 (index.html 옆에 함께 올려요. 없어도 게임은 그대로 돼요)
// index.html 과 class_bundle.json 은 언제나 인터넷에서 새것을 먼저 찾고, 인터넷이 끊겼을 때만 보관해 둔 것을 열어요.
// 그래서 파일을 새로 올리면 다음에 열 때 바로 새 게임이 됩니다. 이 파일은 고치지 않아도 돼요.
const BOX = 'muruk-10';
const CORE = ['index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const at = name => new URL(name, self.registration.scope).href;
const keep = async (key, res) => { try { await (await caches.open(BOX)).put(at(key), res); } catch { /* 자리가 모자라면 보관하지 않음 */ } };
const kept = async key => (await caches.open(BOX)).match(at(key));

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(Promise.all(CORE.map(k => fetch(at(k), { cache: 'no-cache' }).then(r => r.ok ? keep(k, r) : null).catch(() => null))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('muruk-') && k !== BOX).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/** 인터넷 먼저. 보관한 것이 있는데 인터넷이 아주 느리면 보관한 것을 먼저 보여 줌 */
async function fresh(req, key, wait) {
  const old = await kept(key);
  const net = fetch(req, { cache: 'no-cache' }).then(async r => { if (r.ok) await keep(key, r.clone()); return r; });
  if (!old) return net;
  // 서버가 잠깐 아플 때(5xx 등)도 보관해 둔 것을 엶. 404 는 선생님이 지운 것이므로 그대로 알려 줌
  const good = net.then(r => r.ok || r.status === 404 ? r : old);
  good.catch(() => {});
  const spare = old.clone();
  return Promise.race([good.catch(() => old), new Promise(done => setTimeout(() => done(spare), wait))]);
}
const json = t => new Response(t, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), scope = new URL(self.registration.scope);
  if (req.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const name = url.pathname.slice(scope.pathname.length);
  if (name === '' || name === 'index.html') {
    e.respondWith(fresh(at('index.html'), 'index.html', 12000).catch(() => new Response('<meta charset="utf-8"><title>무럭무럭 텃밭마을</title><p style="font:20px sans-serif;text-align:center;margin-top:20vh">인터넷에 연결한 뒤 다시 열어 주세요.</p>', { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })));
    return;
  }
  if (name === 'class_bundle.json') {
    // 선생님이 아직 올리지 않았으면(404) 빈 묶음을 돌려줘서 조용히 본보기 반으로 놂
    e.respondWith(fresh(req.url, name, 9000).then(r => r.status === 404 ? json('{}') : r).catch(() => json('{}')));
    return;
  }
  if (CORE.includes(name)) e.respondWith(fresh(req.url, name, 6000));
});
