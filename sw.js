const CACHE_NAME = 'honorda-rpg-v11';

// Arquivos essenciais para funcionar offline
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './styles.css',
  './script.js',
  './manifest.json',
  './hunurda192.png',
  './hunurda512.png',
  // Fontes locais — evita a fonte cursiva fallback quando offline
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

// Instalação do Service Worker e cacheamento inicial
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Fazendo cache dos arquivos...');
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  // Não forçamos o skipWaiting aqui para evitar quebrar a página que já está aberta,
  // isso é controlado pelo seu HTML.
});

// Ativação e limpeza de caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Apagando cache antigo:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Escuta a mensagem enviada pelo HTML para atualizar a versão imediatamente
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Estratégia de Fetch (Cache First com Stale-While-Revalidate para recursos estáticos)
self.addEventListener('fetch', (event) => {
  // Ignora requisições para a API do GitHub (não queremos colocar o Gist Sync em cache)
  if (event.request.url.includes('api.github.com')) {
    return; // Deixa o navegador lidar normalmente pela rede
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      // Faz a busca na rede em segundo plano para manter o cache atualizado
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        // Se a resposta for válida, atualiza o cache
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // Ignora erros de rede se estiver offline
      });

      // Retorna o que estiver no cache imediatamente. Se não houver, espera a rede.
      return cachedResponse || fetchPromise;
    })
  );
});
