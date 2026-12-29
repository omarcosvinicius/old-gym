// Avatar: opções, limpeza dos dados e montagem do desenho, tudo no aparelho.
// Nos dados ficam só as escolhas, nunca uma imagem. Testado em testes/teste_avatar.mjs e testes/tela_avatar.mjs.
import { LADO, PARTES } from './avatar-partes.js';

// Cores em [vermelho, verde, azul]. Mudar o nome de uma opção faz quem a escolheu voltar ao padrão.
export const OPCOES = {
  pele: { titulo: 'Cor da pele', cores: true, itens: {
    clara: ['Clara', [246, 204, 176]], media: ['Média', [234, 179, 142]], morena: ['Morena', [196, 138, 100]],
    negra: ['Negra', [142, 92, 64]], retinta: ['Retinta', [98, 64, 48]] } },
  rosto: { titulo: 'Formato do rosto', itens: { reto: ['Reto'], redondo: ['Redondo'], quadrado: ['Quadrado'] } },
  orelhas: { titulo: 'Orelhas', itens: { medias: ['Médias'], grandes: ['Grandes'] } },
  cabelo: { titulo: 'Corte', itens: {
    curto: ['Curto'], cacheado: ['Cacheado'], degrade: ['Degradê'], tras: ['Para trás'], black: ['Black power'], mullet: ['Mullet'], careca: ['Careca'] } },
  corCabelo: { titulo: 'Cor do cabelo e da barba', cores: true, itens: {
    preto: ['Preto', [44, 40, 42]], escuro: ['Castanho-escuro', [82, 52, 34]], castanho: ['Castanho', [122, 78, 48]],
    ruivo: ['Ruivo', [176, 78, 34]], loiro: ['Loiro', [222, 178, 98]], grisalho: ['Grisalho', [164, 164, 166]] } },
  barba: { titulo: 'Barba', itens: { sem: ['Sem barba'], bigode: ['Bigode'], cavanhaque: ['Cavanhaque'], cheia: ['Cheia'] } },
  sobrancelha: { titulo: 'Sobrancelha', itens: { preta: ['Preta'], natural: ['Da cor do cabelo'] } },
  olhos: { titulo: 'Formato dos olhos', itens: { estreitos: ['Estreitos'], redondos: ['Redondos'] } },
  corOlhos: { titulo: 'Cor dos olhos', cores: true, itens: {
    escuros: ['Castanho-escuro', [62, 46, 36]], castanhos: ['Castanho', [134, 82, 40]], mel: ['Mel', [186, 136, 50]],
    verdes: ['Verde', [106, 140, 64]], azuis: ['Azul', [84, 144, 190]], cinza: ['Cinza', [140, 150, 158]] } },
  boca: { titulo: 'Boca', itens: { seria: ['Séria'], sorriso: ['Sorriso leve'] } },
};

// O que aparece em cada botão da edição.
export const CATEGORIAS = {
  pele: ['Pele', ['pele']], rosto: ['Rosto', ['rosto']], orelhas: ['Orelhas', ['orelhas']], cabelo: ['Cabelo', ['cabelo', 'corCabelo']],
  barba: ['Barba', ['barba', 'corCabelo']], sobrancelha: ['Sobrancelha', ['sobrancelha']], olhos: ['Olhos', ['olhos', 'corOlhos']], boca: ['Boca', ['boca']],
};

export const AVATAR_PADRAO = {
  pele: 'media', rosto: 'reto', orelhas: 'medias', cabelo: 'curto', corCabelo: 'escuro',
  barba: 'sem', sobrancelha: 'preta', olhos: 'estreitos', corOlhos: 'castanhos', boca: 'seria',
};

const valida = (grupo, v) => typeof v === 'string' && Object.hasOwn(OPCOES[grupo].itens, v);

// null = a pessoa não criou um avatar. Opção desconhecida volta ao padrão.
export function limparAvatar(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  return Object.fromEntries(Object.entries(AVATAR_PADRAO).map(([g, padrao]) => [g, valida(g, a[g]) ? a[g] : padrao]));
}

const ATRAS = ['tras', 'black', 'mullet']; // cabelos que passam atrás das orelhas e do rosto

// Nomes das imagens que este avatar usa.
export function partesDoAvatar(a) {
  return [
    'base',
    a.orelhas === 'grandes' && 'orelhas-grandes',
    a.rosto !== 'reto' && `rosto-${a.rosto}`,
    ...(a.barba === 'cheia' ? [`fundo-barba-${a.rosto}`, `barba-${a.rosto}`] : [a.barba !== 'sem' && a.barba]),
    ...(a.cabelo !== 'careca' ? [`sombra-${a.cabelo}`, `cabelo-${a.cabelo}`] : []),
    a.olhos === 'redondos' && 'olhos-redondos',
    a.sobrancelha === 'natural' && 'sobrancelha-natural',
    a.boca === 'sorriso' && 'boca-sorriso',
  ].filter(Boolean);
}

// ---------- Montagem ----------
const imagens = new Map(); // nome -> promessa da imagem
const prontos = new Map(); // escolhas -> desenho pronto
const MAX_PRONTOS = 12;

async function baixar(nome) {
  const im = new Image();
  im.src = `icones/avatar/${nome}.webp`;
  await im.decode();
  return im;
}

function carregar(nome) {
  if (!imagens.has(nome)) {
    // Uma falha passageira é resolvida na segunda tentativa. Falhou de novo (sem internet): esquece, para tentar no próximo toque.
    const pedido = baixar(nome).catch(() => new Promise(r => setTimeout(r, 300)).then(() => baixar(nome)));
    imagens.set(nome, pedido.catch(e => { imagens.delete(nome); throw e; }));
  }
  return imagens.get(nome);
}

// Deixa as imagens guardadas no aparelho, para o avatar aparecer sem internet.
export const baixarAvatar = a => Promise.all(partesDoAvatar(a).map(carregar)).catch(() => {});

const suave = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const luzDe = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
const cor = (grupo, a) => OPCOES[grupo].itens[a[grupo]][1];
const E = LADO / 1024; // as medidas abaixo são do desenho original, de 1024 x 1024

function novaTela() {
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  return c.getContext('2d', { willReadFrequently: true });
}

function misturar(d, i, r, g, b, p) {
  d[i] += (r - d[i]) * p;
  d[i + 1] += (g - d[i + 1]) * p;
  d[i + 2] += (b - d[i + 2]) * p;
}

// Pele, íris e sobrancelha recebem a cor escolhida; sombras e contorno preto continuam no lugar.
function colorir(x, a) {
  const q = x.getImageData(0, 0, LADO, LADO), d = q.data;
  const iris = cor('corOlhos', a), cab = cor('corCabelo', a), base = OPCOES.pele.itens.media[1];
  const pele = cor('pele', a).map((c, k) => c / base[k]);
  const redondos = a.olhos === 'redondos', raio = redondos ? 16 : 14.3, meio = redondos ? 84 : 52;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const n = i / 4, px = (n % LADO) / E, py = Math.floor(n / LADO) / E, luz = luzDe(d, i);
    let olho = 0, sob = 0;
    if (py > 335 && py < 375) {
      const r = Math.min(Math.hypot(px - 438.5, py - 355), Math.hypot(px - 585, py - 355));
      olho = (1 - suave(raio - 1, raio + 0.5, r)) * (1 - suave(8, 22, d[i] - d[i + 1])); // tom de pele dentro do círculo é pálpebra
    }
    if (a.sobrancelha === 'natural' && py > 300 && py < 340 && ((px > 374 && px < 492) || (px > 533 && px < 650))) sob = 1 - suave(60, 125, luz);
    const p = suave(0.08, 0.22, (d[i] - d[i + 2]) / Math.max(d[i], 1)) * suave(20, 70, d[i]) * (1 - olho) * (1 - sob);
    if (p) misturar(d, i, Math.min(255, d[i] * pele[0]), Math.min(255, d[i + 1] * pele[1]), Math.min(255, d[i + 2] * pele[2]), p);
    if (olho) {
      const f = suave(14, meio, luz) * 1.05, b = suave(110, 170, luz); // b: o brilho fica branco, sem a cor original
      const [r, g, az] = iris.map(c => c * f + (luz - c * f) * b);
      misturar(d, i, r, g, az, olho);
    }
    if (sob) {
      const f = 0.32 + 0.5 * Math.min(1, luz / 70);
      misturar(d, i, cab[0] * f, cab[1] * f, cab[2] * f, sob);
    }
  }
  x.putImageData(q, 0, 0);
}

// Cabelo e barba: do contorno preto à cor escolhida e, nas mechas claras, um pouco além dela.
function pintarPelos(x, por, nome, a, { sorriso = false, atras = false } = {}) {
  const h = novaTela(), cab = cor('corCabelo', a);
  por(h, nome);
  const q = h.getImageData(0, 0, LADO, LADO), d = q.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const luz = luzDe(d, i), f = suave(8, 78, luz), b = suave(75, 150, luz) * 0.45;
    for (let k = 0; k < 3; k++) {
      const c = cab[k] * f;
      d[i + k] = c + (255 - c) * b * (cab[k] / 255 * 0.6 + 0.25);
    }
  }
  h.putImageData(q, 0, 0);
  h.scale(E, E);
  h.globalCompositeOperation = 'destination-out';
  if (sorriso) { // os cantos do sorriso sobem para baixo do bigode: abre espaço para eles
    for (const [cx, cy] of [[449, 512], [578, 512]]) {
      const g = h.createRadialGradient(cx, cy, 5, cx, cy, 12);
      g.addColorStop(0, '#000');
      g.addColorStop(1, 'transparent');
      h.fillStyle = g;
      h.fillRect(cx - 14, cy - 14, 28, 28);
    }
  }
  if (atras) { // apaga do cabelo o que as orelhas grandes, o rosto e a barba cobrem
    const cortar = (parte, areas) => {
      h.save();
      h.beginPath();
      for (const r of areas) h.rect(...r);
      h.clip();
      h.scale(1 / E, 1 / E);
      por(h, parte);
      h.restore();
    };
    const queixo = [[0, 400, 1024, 205]];
    if (a.orelhas === 'grandes') cortar('orelhas-grandes', [[0, 300, 352, 200], [672, 300, 352, 200]]);
    if (a.rosto !== 'reto') cortar(`rosto-${a.rosto}`, queixo);
    if (a.barba === 'cheia') cortar(`barba-${a.rosto}`, queixo);
  }
  x.drawImage(h.canvas, 0, 0);
}

async function montar(a) {
  const nomes = partesDoAvatar(a);
  const lista = await Promise.all(nomes.map(carregar));
  const im = Object.fromEntries(nomes.map((n, i) => [n, lista[i]]));
  const por = (x, n) => x.drawImage(im[n], ...PARTES[n]);
  const x = novaTela();
  por(x, 'base');
  if (a.orelhas === 'grandes') por(x, 'orelhas-grandes');
  if (a.barba === 'cheia') por(x, `fundo-barba-${a.rosto}`);
  else if (a.rosto !== 'reto') por(x, `rosto-${a.rosto}`); // o rosto fica na frente das orelhas
  if (a.cabelo !== 'careca') por(x, `sombra-${a.cabelo}`); // a sombra na testa recebe a cor da pele
  for (const n of ['olhos-redondos', 'sobrancelha-natural', 'boca-sorriso']) if (im[n]) por(x, n);
  colorir(x, a);
  if (a.barba === 'cheia') pintarPelos(x, por, `barba-${a.rosto}`, a, { sorriso: a.boca === 'sorriso' });
  else if (a.barba !== 'sem') pintarPelos(x, por, a.barba, a);
  if (a.cabelo !== 'careca') pintarPelos(x, por, `cabelo-${a.cabelo}`, a, { atras: ATRAS.includes(a.cabelo) });
  return x.canvas;
}

// Desenha no canvas. Devolve false se faltou alguma imagem (sem internet na primeira vez).
export async function desenharAvatar(canvas, a) {
  const chave = JSON.stringify(a);
  canvas.dataset.pedido = chave;
  let pronto = prontos.get(chave);
  if (!pronto) {
    try {
      pronto = await montar(a);
    } catch {
      return canvas.dataset.pedido !== chave;
    }
    prontos.set(chave, pronto);
    if (prontos.size > MAX_PRONTOS) prontos.delete(prontos.keys().next().value);
  }
  if (canvas.dataset.pedido !== chave) return true; // a pessoa já escolheu outra coisa
  canvas.width = canvas.height = LADO;
  canvas.getContext('2d').drawImage(pronto, 0, 0);
  canvas.dataset.pronto = chave;
  return true;
}
