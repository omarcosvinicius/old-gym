// Guarda o app no aparelho para funcionar sem internet.
// Abre sempre pela cópia guardada (rápido na academia) e busca a versão nova
// em segundo plano: uma atualização publicada aparece na próxima abertura.
const CACHE = 'meu-treino-v16';
const ARQUIVOS = [
  './', './index.html', './manifest.webmanifest', './css/estilo.css', './css/abertura.css',
  './js/app.js', './js/logica.js', './js/series.js', './js/ajuda.js', './js/nuvem.js', './js/cripto.js', './js/conta.js', './js/config.js',
  './js/grafico.js', './js/descanso.js', './js/bloqueio.js', './js/abertura.js', './js/resumo.js', './js/dicas.js', './js/frases.js', './js/avatar.js', './js/avatar-partes.js', './js/corpo.js',
  './icones/icone-180.png', './icones/icone-192.png', './icones/icone-512.png',
  './icones/aba.png', './icones/logo.png', './icones/nome.webp',
  './icones/pose-frente.webp', './icones/pose-lado.webp', './icones/pose-costas.webp', './icones/anilha.webp', './icones/barra-fundo.webp', './icones/barra-frente.webp',
  './icones/emblema.webp', './icones/ic-treinos.webp', './icones/ic-calendario.svg', './icones/ic-avaliacoes.svg', './icones/ic-conta.webp',
  './icones/pose-treinos.webp', './icones/pose-calendario.webp', './icones/pose-avaliacoes.webp', './icones/pose-conta.webp',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(chaves =>
    Promise.all(chaves.filter(k => k.startsWith('meu-treino-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const guardado = await cache.match(e.request, { ignoreSearch: true });
    const daRede = fetch(e.request).then(resp => {
      if (resp.ok) cache.put(e.request, resp.clone());
      return resp;
    }).catch(() => null);
    if (guardado) {
      e.waitUntil(daRede);
      return guardado;
    }
    return (await daRede) || (await cache.match('./index.html')) || Response.error();
  }));
});

// ---------- Exercício atual na tela de bloqueio (ver js/bloqueio.js) ----------
// A página pode estar pausada: o "Concluir" é resolvido aqui, e a página recebe o recado depois.
const RECADOS = 'treino-bloqueio';

async function concluirPeloAviso({ treino, data, cartoes }) {
  const [feito, ...resto] = cartoes;
  if (!resto.length) return;
  const cache = await caches.open(RECADOS);
  await Promise.all(feito.ids.map(id =>
    cache.put(`./recado/${encodeURIComponent(id)}`, new Response(JSON.stringify({ treino, data, id })))));
  await self.registration.showNotification(resto[0].titulo, { ...resto[0].opcoes, data: { treino, data, cartoes: resto } });
  for (const pagina of await self.clients.matchAll({ type: 'window' })) pagina.postMessage('recado-treino');
}

async function abrirApp() {
  const [pagina] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return pagina ? pagina.focus() : self.clients.openWindow('./');
}

self.addEventListener('notificationclick', e => {
  e.waitUntil(e.action === 'concluir' ? concluirPeloAviso(e.notification.data) : abrirApp());
});
