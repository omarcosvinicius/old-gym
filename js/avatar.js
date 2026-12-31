// Avatar: opções, limpeza dos dados e montagem do desenho, tudo no aparelho.
// Nos dados ficam só as escolhas, nunca uma imagem. Testado em testes/teste_avatar.mjs e testes/tela_avatar.mjs.
import { LADO, PARTES } from './avatar-partes.js';
import { CORPOS, limparCorpo } from './corpo.js';

const CORES_TECIDO = {
  preta: ['Preta', [40, 40, 42]], cinza: ['Cinza', [128, 132, 138]], branca: ['Branca', [232, 230, 226]], marinho: ['Azul-marinho', [38, 58, 112]],
  azul: ['Azul', [36, 112, 200]], verde: ['Verde', [38, 122, 74]], vermelha: ['Vermelha', [188, 36, 40]], dourada: ['Dourada', [214, 160, 52]],
};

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
  roupa: { titulo: 'Roupa', itens: { bermuda: ['Bermuda'], sunga: ['Sunga'] } },
  corRoupa: { titulo: 'Cor da roupa', cores: true, itens: CORES_TECIDO },
  corRegata: { titulo: 'Cor da regata', cores: true, itens: CORES_TECIDO },
};

// O que aparece em cada botão da edição.
export const CATEGORIAS = {
  pele: ['Pele', ['pele']], rosto: ['Rosto', ['rosto', 'orelhas']], cabelo: ['Cabelo', ['cabelo', 'corCabelo']],
  barba: ['Barba', ['barba', 'corCabelo']], olhos: ['Olhos', ['olhos', 'corOlhos', 'sobrancelha']], boca: ['Boca', ['boca']],
  corpo: ['Corpo', []], // os 10 corpos, ver escolhaDoCorpo em app.js
  roupa: ['Roupa', ['roupa', 'corRoupa', 'corRegata']],
};

export const AVATAR_PADRAO = {
  pele: 'media', rosto: 'reto', orelhas: 'medias', cabelo: 'curto', corCabelo: 'escuro',
  barba: 'sem', sobrancelha: 'preta', olhos: 'estreitos', corOlhos: 'castanhos', boca: 'seria',
  roupa: 'bermuda', corRoupa: 'preta', corRegata: 'preta',
};

const valida = (grupo, v) => typeof v === 'string' && Object.hasOwn(OPCOES[grupo].itens, v);

// null = a pessoa não criou um avatar. Opção desconhecida volta ao padrão.
export function limparAvatar(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  const limpo = Object.fromEntries(Object.entries(AVATAR_PADRAO).map(([g, padrao]) => [g, valida(g, a[g]) ? a[g] : padrao]));
  const corpo = limparCorpo(a.corpo); // só existe depois que a pessoa escolhe
  return corpo ? { ...limpo, corpo } : limpo;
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
const minis = new Map();   // miniaturas dos corpos: escolhas -> promessa do desenho pequeno
const MAX_MINIS = 20;
const MINI = 216;          // largura da miniatura, em pontos

export const imagemDoCorpo = (corpo, a) => `icones/corpo/${corpo}-${a.roupa}.webp`;
const imagemDaParte = nome => `icones/avatar/${nome}.webp`;

async function baixar(endereco) {
  const im = new Image();
  im.src = endereco;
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

// Os corpos são baixados sempre todos juntos, os 10 da roupa: pedir só um contaria ao servidor a faixa de gordura da pessoa.
const corpos = new Map(); // roupa -> promessa de { c1: arquivo, ... }

async function baixarCorpo(endereco) {
  const r = await fetch(endereco);
  const arquivo = await r.blob();
  // Sem internet, o sw.js pode responder com a página inicial.
  if (!r.ok || !arquivo.type.startsWith('image/')) throw new Error('imagem não baixada');
  return arquivo;
}

function carregarCorpos(roupa) {
  if (!corpos.has(roupa)) {
    const pedidos = CORPOS.map(async c => {
      const endereco = imagemDoCorpo(c, { roupa });
      const arquivo = await baixarCorpo(endereco).catch(() => new Promise(r => setTimeout(r, 300)).then(() => baixarCorpo(endereco)));
      return [c, arquivo];
    });
    corpos.set(roupa, Promise.all(pedidos).then(Object.fromEntries).catch(e => { corpos.delete(roupa); throw e; }));
  }
  return corpos.get(roupa);
}

// Deixa as imagens guardadas no aparelho, para o avatar aparecer sem internet.
export const baixarAvatar = (a, corpo) =>
  Promise.all([...partesDoAvatar(a).map(n => carregar(imagemDaParte(n))), corpo && carregarCorpos(a.roupa)]).catch(() => {});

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

// ---------- Corpo inteiro ----------
// Medidas no desenho original dos corpos (832 x 1248), feitas por previa/avatar/montagem/encaixe.py.
const CABECA = { x: 241.6, y: 61.7, lado: 1024 * 0.34 };
const CORPO = { x: 146, y: 250, w: 540, h: 965 };   // caixa das imagens de icones/corpo/
const TOPO = 60, NITIDEZ = 1.5;                     // começo do desenho, com espaço para o cabelo mais alto

// Deixa só a cabeça e o pescoço: daí para baixo, vale o corpo.
function tirarOmbros(x) {
  const q = x.getImageData(0, 0, LADO, LADO), d = q.data;
  for (let i = 3; i < d.length; i += 4) {
    const n = (i - 3) / 4, px = (n % LADO) / E, py = Math.floor(n / LADO) / E;
    if (!d[i] || py < 600) continue;
    const lado = (py - 600) * 0.55; // o queixo afina
    d[i] *= (1 - suave(655, 690, py)) * suave(400 + lado, 412 + lado, px) * (1 - suave(616 - lado, 628 - lado, px));
  }
  x.putImageData(q, 0, 0);
}

const cinza = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);

// Tecido é uma faixa contínua de cinza-escuro. As mais curtas são contorno das mãos e das pernas.
function acharTecido(d, largura, y0, y1) {
  const achado = new Uint8Array(d.length / 4), MINIMO = 16;
  for (let y = y0; y <= y1; y++) {
    for (let x = 0, inicio = 0; x <= largura; x++) {
      const n = y * largura + x, i = n * 4;
      if (x < largura && d[i + 3] && luzDe(d, i) < 110 && cinza(d, i) < 26) continue;
      if (x - inicio >= MINIMO) achado.fill(1, y * largura + inicio, n);
      inicio = x + 1;
    }
  }
  return achado;
}

// O contorno preto continua preto.
function pintarTecido(d, tecidos, rgb) {
  for (let n = 0; n < tecidos.length; n++) {
    if (!tecidos[n]) continue;
    const i = n * 4, luz = luzDe(d, i), tecido = 1 - suave(12, 26, cinza(d, i));
    const f = suave(6, 34, luz) * Math.min(1.12, 0.45 + luz / 80);
    if (tecido) misturar(d, i, ...rgb.map(c => Math.min(255, c * f)), tecido);
  }
}

// Regata do busto. Embaixo do queixo, o preto é sombra, não tecido.
function colorirRegata(x, a) {
  if (a.corRegata === 'preta') return;
  const q = x.getImageData(0, 0, LADO, LADO), tecidos = acharTecido(q.data, LADO, Math.round(636 * E), LADO - 1);
  for (let y = Math.round(636 * E); y < 700 * E; y++) tecidos.fill(0, y * LADO + Math.round(385 * E), y * LADO + Math.round(645 * E));
  pintarTecido(q.data, tecidos, cor('corRegata', a));
  x.putImageData(q, 0, 0);
}

function colorirCorpo(x, a) {
  const q = x.getImageData(0, 0, CORPO.w, CORPO.h), d = q.data;
  const base = OPCOES.pele.itens.media[1], pele = cor('pele', a).map((c, k) => c / base[k]);
  const tecidos = a.corRoupa !== 'preta' && acharTecido(d, CORPO.w, 570 - CORPO.y, 870 - CORPO.y);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const p = suave(0.08, 0.22, (d[i] - d[i + 2]) / Math.max(d[i], 1)) * suave(20, 70, d[i]);
    if (p) misturar(d, i, Math.min(255, d[i] * pele[0]), Math.min(255, d[i + 1] * pele[1]), Math.min(255, d[i + 2] * pele[2]), p);
  }
  if (tecidos) pintarTecido(d, tecidos, cor('corRoupa', a));
  x.putImageData(q, 0, 0);
}

// Nome do app perto da barra da bermuda, na perna à direita da tela, do tamanho da perna de cada corpo.
const LOGO = 'icones/nome.webp', ALTURA_LOGO = 796;

function lugarDaLogo(x) {
  const meio = CORPO.w / 2, d = x.getImageData(meio, ALTURA_LOGO - CORPO.y, meio, 1).data;
  let de = -1, ate = -1;
  for (let n = 0; n < meio; n++) {
    if (d[n * 4 + 3] < 200 || luzDe(d, n * 4) > 110 || cinza(d, n * 4) > 26) continue;
    if (de < 0) de = n;
    ate = n;
  }
  return { centro: meio + (de + ate) / 2 + (ate - de) * 0.03, largura: (ate - de) * 0.66 };
}

// A cabeça é a mesma nos 10 corpos: guarda a última.
let ultimaCabeca = {};
function montarCabeca(a, chave) {
  if (ultimaCabeca.chave !== chave) {
    const esta = ultimaCabeca = { chave, desenho: montar(a, true) };
    esta.desenho.catch(() => { if (ultimaCabeca === esta) ultimaCabeca = {}; });
  }
  return ultimaCabeca.desenho;
}

async function montarInteiro(a, corpo) {
  const daCabeca = JSON.stringify({ ...a, roupa: '', corRoupa: '', corRegata: '', corpo: undefined });
  const [cabeca, im, logo] = await Promise.all([montarCabeca(a, daCabeca), carregarCorpos(a.roupa).then(todos => createImageBitmap(todos[corpo])), a.roupa === 'bermuda' && carregar(LOGO)]);
  const c = document.createElement('canvas');
  c.width = CORPO.w;
  c.height = CORPO.h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  const lugar = logo && lugarDaLogo(x); // antes de colorir, quando o tecido ainda é cinza
  colorirCorpo(x, a);
  const tela = document.createElement('canvas');
  tela.width = CORPO.w * NITIDEZ;
  tela.height = (CORPO.y + CORPO.h - TOPO) * NITIDEZ;
  const t = tela.getContext('2d');
  t.imageSmoothingQuality = 'high';
  t.scale(NITIDEZ, NITIDEZ);
  t.drawImage(c, 0, CORPO.y - TOPO);
  if (lugar) {
    const altura = lugar.largura * logo.height / logo.width;
    t.drawImage(logo, lugar.centro - lugar.largura / 2, ALTURA_LOGO - TOPO - altura / 2, lugar.largura, altura);
  }
  t.drawImage(cabeca, CABECA.x - CORPO.x, CABECA.y - TOPO, CABECA.lado, CABECA.lado);
  return tela;
}

async function montarMini(a, corpo) {
  const inteiro = await montarInteiro(a, corpo);
  const c = document.createElement('canvas');
  c.width = MINI;
  c.height = Math.round(MINI * inteiro.height / inteiro.width);
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(inteiro, 0, 0, c.width, c.height);
  return c;
}

async function montar(a, soCabeca = false) {
  const nomes = partesDoAvatar(a);
  const lista = await Promise.all(nomes.map(n => carregar(imagemDaParte(n))));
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
  if (!soCabeca) colorirRegata(x, a);
  else tirarOmbros(x); // antes da barba e do cabelo, que podem descer até o ombro
  if (a.barba === 'cheia') pintarPelos(x, por, `barba-${a.rosto}`, a, { sorriso: a.boca === 'sorriso' });
  else if (a.barba !== 'sem') pintarPelos(x, por, a.barba, a);
  if (a.cabelo !== 'careca') pintarPelos(x, por, `cabelo-${a.cabelo}`, a, { atras: ATRAS.includes(a.cabelo) });
  return x.canvas;
}

// Desenha no canvas: o busto ou, com o corpo (c1 a c10, ver corpo.js), a pessoa inteira. Devolve false se faltou alguma imagem (sem internet na primeira vez).
export async function desenharAvatar(canvas, a, corpo = null) {
  const chave = JSON.stringify(corpo ? { ...a, corRegata: '', corpo } : { ...a, roupa: '', corRoupa: '', corpo: undefined }); // a regata só aparece no busto; a roupa, só no corpo
  canvas.dataset.pedido = chave;
  let pronto = prontos.get(chave);
  if (!pronto) {
    try {
      pronto = await (corpo ? montarInteiro(a, corpo) : montar(a));
    } catch {
      return canvas.dataset.pedido !== chave;
    }
    prontos.set(chave, pronto);
    if (prontos.size > MAX_PRONTOS) prontos.delete(prontos.keys().next().value);
  }
  if (canvas.dataset.pedido !== chave) return true; // a pessoa já escolheu outra coisa
  mostrar(canvas, pronto, chave);
  return true;
}

// Miniatura de um corpo, para a pessoa escolher.
export async function desenharMini(canvas, a, corpo) {
  const chave = JSON.stringify({ ...a, corRegata: '', corpo, mini: true });
  canvas.dataset.pedido = chave;
  if (!minis.has(chave)) {
    minis.set(chave, montarMini(a, corpo));
    if (minis.size > MAX_MINIS) minis.delete(minis.keys().next().value);
  }
  try {
    const pronto = await minis.get(chave);
    if (canvas.dataset.pedido === chave) mostrar(canvas, pronto, chave);
    return true;
  } catch {
    minis.delete(chave);
    return canvas.dataset.pedido !== chave;
  }
}

function mostrar(canvas, pronto, chave) {
  canvas.width = pronto.width;
  canvas.height = pronto.height;
  canvas.getContext('2d').drawImage(pronto, 0, 0);
  canvas.dataset.pronto = chave;
}
