const CACHE_NAME = 'honorda-rpg-v12';

// Arquivos do app (precisam sempre vir da rede quando houver conexão,
// para que um deploy no GitHub não fique preso no cache antigo).
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './script.js',
  './manifest.json'
];

// Fontes locais (fallback offline) e ícones — esses podem vir do cache.
const OFFLINE_ASSETS = [
  './hunurda192.png',
  './hunurda512.png',
  './fonts/cinzel-latin-ext.woff2',
  './fonts/cinzel-latin.woff2',
  './fonts/cinzel-decorative-400-latin-ext.woff2',
  './fonts/cinzel-decorative-400-latin.woff2',
  './fonts/cinzel-decorative-700-latin-ext.woff2',
  './fonts/cinzel-decorative-700-latin.woff2',
  './fonts/cinzel-decorative-900-latin-ext.woff2',
  './fonts/cinzel-decorative-900-latin.woff2',
  './fonts/im-fell-english-regular-latin.woff2',
  './fonts/im-fell-english-italic-latin.woff2',
  './fonts/special-elite-latin-ext.woff2',
  './fonts/special-elite-latin.woff2'
];

const ASSETS_TO_CACHE = [...APP_SHELL, ...OFFLINE_ASSETS];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Mensagem antiga mantida por compatibilidade.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isAppShell(request, url) {
  if (url.origin !== self.location.origin) return false;
  if (request.mode === 'navigate') return true;
  return /\/(index\.html|styles\.css|script\.js|manifest\.json)$/.test(url.pathname) ||
         url.pathname === '/' || url.pathname.endsWith('/');
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    // cache: 'reload' ignora o cache HTTP do navegador e busca a versão publicada.
    const response = await fetch(request, { cache: 'reload' });
    if (response && response.status === 200 && response.type === 'basic') {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request) || await cache.match('./index.html');
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.status === 200 && response.type === 'basic') {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    if (request.mode === 'navigate') {
      const fallback = await cache.match('./index.html');
      if (fallback) return fallback;
    }
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Nada de cache de API/sync.
  if (url.hostname === 'api.github.com' || url.hostname.endsWith('githubusercontent.com')) return;

  // Google Fonts é deixado para o navegador: online ele carrega a fonte original;
  // offline o CSS local (com outros nomes de família) entra como fallback.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') return;

  if (isAppShell(event.request, url)) {
    event.respondWith(networkFirst(event.request));
    return;
  }

  event.respondWith(cacheFirst(event.request));
});
