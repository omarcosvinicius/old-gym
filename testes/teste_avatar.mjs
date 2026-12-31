// Avatar: limpeza das escolhas, dados antigos e imagens de cada opção.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as L from '../js/logica.js';
import { OPCOES, CATEGORIAS, AVATAR_PADRAO, limparAvatar, partesDoAvatar, imagemDoCorpo } from '../js/avatar.js';
import { escolherCorpo, corpoComEvolucao, CORPOS } from '../js/corpo.js';
import { PARTES } from '../js/avatar-partes.js';

const raiz = new URL('../', import.meta.url);
const ida = x => JSON.parse(JSON.stringify(x));

test('sem avatar continua sem avatar; dados da versão 5 entram sem mudar o resto', () => {
  for (const nada of [undefined, null, '', 'x', 1, []]) assert.equal(limparAvatar(nada), null);
  const e = L.estadoInicial();
  L.salvarAvaliacao(e, { data: '2026-12-01', peso: 80 });
  const { avatar, ...v5 } = ida(e);
  assert.equal(avatar, null);
  assert.deepEqual(L.normalizarEstado({ ...v5, versao: 5 }), e);
});

test('escolhas válidas são mantidas; as desconhecidas voltam ao padrão', () => {
  const a = { ...AVATAR_PADRAO, cabelo: 'black', barba: 'cheia', pele: 'retinta' };
  assert.deepEqual(limparAvatar(ida(a)), a);
  assert.deepEqual(limparAvatar({ ...a, cabelo: '"><img src=x>', olhos: 'toString', boca: 3, pele: ['clara'], foto: 'x' }), { ...a, pele: 'media', cabelo: 'curto' });
  assert.deepEqual(limparAvatar({}), AVATAR_PADRAO);
  const e = L.estadoInicial();
  e.avatar = a;
  assert.deepEqual(L.normalizarEstado(ida(e)).avatar, a);
  assert.equal(L.temConteudo(e), true, 'só o avatar já é conteúdo: a sincronização não pode descartar');
});

test('padrão e botões da edição cobrem todas as opções', () => {
  assert.deepEqual(Object.keys(AVATAR_PADRAO).sort(), Object.keys(OPCOES).sort());
  for (const [g, v] of Object.entries(AVATAR_PADRAO)) assert.ok(OPCOES[g].itens[v], g);
  assert.deepEqual([...new Set(Object.values(CATEGORIAS).flatMap(c => c[1]))].sort(), Object.keys(OPCOES).sort());
});

test('toda combinação de formas tem as imagens, e nenhuma imagem sobra', () => {
  const formas = Object.entries(OPCOES).filter(([, o]) => !o.cores);
  const usadas = new Set();
  const combinar = (i, a) => {
    if (i === formas.length) return partesDoAvatar(a).forEach(p => usadas.add(p));
    for (const v of Object.keys(formas[i][1].itens)) combinar(i + 1, { ...a, [formas[i][0]]: v });
  };
  combinar(0, { ...AVATAR_PADRAO });
  for (const p of usadas) assert.ok(PARTES[p] && existsSync(new URL(`icones/avatar/${p}.webp`, raiz)), p);
  assert.deepEqual(readdirSync(new URL('icones/avatar/', raiz)).map(f => f.replace('.webp', '')).sort(), [...usadas].sort());
  assert.deepEqual(Object.keys(PARTES).sort(), [...usadas].sort());
});

test('o app guarda o código do avatar para abrir sem internet', () => {
  const sw = readFileSync(new URL('sw.js', raiz), 'utf8');
  for (const f of ['avatar', 'avatar-partes', 'corpo']) assert.ok(sw.includes(`'./js/${f}.js'`), f);
});

test('avatar da versão 6 ganha a bermuda preta e mantém as escolhas', () => {
  const { roupa, corRoupa, corRegata, ...antigo } = { ...AVATAR_PADRAO, cabelo: 'mullet', pele: 'negra' };
  const e = L.normalizarEstado({ ...ida(L.estadoInicial()), versao: 6, avatar: antigo });
  assert.deepEqual(e.avatar, { ...antigo, roupa: 'bermuda', corRoupa: 'preta', corRegata: 'preta' });
  assert.equal(e.versao, L.VERSAO);
  assert.equal(L.corpoAtual(e), null, 'quem já tinha avatar ainda vai escolher o corpo');
});

test('corpo: gordura e músculo são separados', () => {
  const c = (peso, percGordura, cintura, altura = 175) => escolherCorpo({ peso, altura, percGordura, cintura });
  assert.equal(c(60, 10), 'c1', 'magro com pouca gordura não fica forte');
  assert.equal(c(64, 18), 'c2');
  assert.equal(c(70, 25), 'c3');
  assert.equal(c(70, 12), 'c4');
  assert.equal(c(75, 18), 'c5');
  assert.equal(c(88, 26), 'c6', 'com mais gordura, a massa magra exigida é maior');
  assert.equal(c(82, 12), 'c7');
  assert.equal(c(90, 18), 'c8');
  assert.equal(c(100, 25), 'c9');
  assert.equal(c(120, 35), 'c10', 'peso alto não vira músculo');
});

test('corpo: limites de gordura e cintura', () => {
  const c = (percGordura, cintura) => escolherCorpo({ peso: 78, altura: 175, percGordura, cintura });
  assert.deepEqual([13.9, 14, 21.9, 22, 29.9, 30].map(g => ({ c1: 0, c4: 0, c7: 0, c2: 1, c5: 1, c8: 1, c3: 2, c6: 2, c9: 2, c10: 3 })[c(g)]), [0, 1, 1, 2, 2, 3]);
  assert.equal(c(24, 105), 'c10', 'cintura de 60% da altura');
  assert.notEqual(c(24, 104), 'c10');
});

test('corpo: sem peso, altura ou gordura, ou com valor absurdo, não há corpo', () => {
  const bom = { peso: 75, altura: 175, percGordura: 18 };
  for (const k of Object.keys(bom)) for (const v of [undefined, null, 0, -5, 9999, 'x', NaN]) assert.equal(escolherCorpo({ ...bom, [k]: v }), null, `${k}: ${v}`);
  assert.equal(escolherCorpo(), null);
  assert.equal(escolherCorpo({ ...bom, altura: 1.75 }), 'c5', 'altura em metros');
});

test('corpo sugerido: usa a última avaliação, e só a altura pode vir de antes', () => {
  const e = L.estadoInicial();
  assert.equal(L.corpoSugerido(e), null);
  L.salvarAvaliacao(e, { data: '2026-10-01', peso: 60, altura: 175, percGordura: 10 });
  assert.equal(L.corpoSugerido(e), 'c1');
  L.salvarAvaliacao(e, { data: '2026-12-01', peso: 75, percGordura: 18 });
  assert.equal(L.corpoSugerido(e), 'c5');
  L.salvarAvaliacao(e, { data: '2026-11-01', peso: 120, altura: 175, percGordura: 35 });
  assert.equal(L.corpoSugerido(e), 'c5', 'uma avaliação antiga registrada depois não muda o corpo');
  L.salvarAvaliacao(e, { data: '2026-12-10', peso: 75 });
  assert.equal(L.corpoSugerido(e), 'c5', 'sem percentual na última, vale a completa mais recente');
  L.salvarAvaliacao(e, { data: '2026-12-11', peso: 75, subescapular: 20, tricipital: 20, abdominal: 20, suprailiaca: 20 });
  assert.equal(L.corpoSugerido(e), 'c5', 'percentual calculado pelas dobras');
});

test('evolução: sem mudança ou com mudança pequena, fica o corpo escolhido', () => {
  const antes = { gordura: 15, magra: 21 };
  for (const c of CORPOS) for (const [g, m] of [[0, 0], [3.9, 1.4], [-3.9, -1.4], [3.9, -1.4]]) assert.equal(corpoComEvolucao(c, antes, { gordura: 15 + g, magra: 21 + m }), c, `${c} ${g} ${m}`);
});

test('evolução: a diferença muda o corpo a partir do escolhido', () => {
  const de = (c, g, m) => corpoComEvolucao(c, { gordura: 20, magra: 20 }, { gordura: 20 + g, magra: 20 + m });
  assert.equal(de('c5', 0, 2), 'c8');
  assert.equal(de('c5', 0, -2), 'c2');
  assert.equal(de('c5', -5, 0), 'c4');
  assert.equal(de('c5', 5, 0), 'c6');
  assert.equal(de('c2', -5, 2), 'c4', 'mais forte e mais seco');
  assert.equal(de('c6', 5, 0), 'c10');
  assert.equal(de('c10', -5, 0), 'c6');
  assert.equal(de('c7', -10, 9), 'c7', 'não passa do último');
  assert.equal(de('c1', -10, -9), 'c1');
});

test('corpo atual: começa na escolha e segue as avaliações', () => {
  const e = L.estadoInicial();
  assert.equal(L.escolhaDeCorpo(e, 'c2'), null, 'sem avaliação não há ponto de partida');
  const av = L.salvarAvaliacao(e, { data: '2026-12-01', peso: 82, altura: 175, percGordura: 12 });
  assert.equal(L.corpoSugerido(e), 'c7');
  e.avatar = { ...AVATAR_PADRAO };
  assert.equal(L.corpoAtual(e), null);
  e.avatar.corpo = L.escolhaDeCorpo(e, 'c4');
  assert.equal(L.corpoAtual(e), 'c4', 'vale a escolha, não a sugestão');
  assert.deepEqual(L.normalizarEstado(ida(e)).avatar, e.avatar, 'a escolha não se perde ao gravar');
  L.salvarAvaliacao(e, { data: '2027-03-01', peso: 88, percGordura: 12 });
  assert.equal(L.corpoAtual(e), 'c7', 'ganhou músculo');
  L.salvarAvaliacao(e, { ...av, peso: 88 });
  assert.equal(L.corpoAtual(e), 'c4', 'corrigir a avaliação da escolha não vira evolução');
  L.removerAvaliacao(e, av.id);
  assert.equal(L.corpoAtual({ ...e, avaliacoes: [{ ...e.avaliacoes[0], altura: 175 }] }), 'c7', 'excluída: valem as medidas guardadas');
  L.salvarAvaliacao(e, { data: '2027-04-01', cintura: 80 });
  assert.equal(L.corpoSugerido(e), null, 'sem altura em nenhuma, não há medida');
  assert.equal(L.corpoAtual(e), 'c4', 'sem nenhuma completa, fica o escolhido');
  L.salvarAvaliacao(e, { data: '2027-04-02', altura: 175 });
  assert.equal(L.corpoAtual(e), 'c7', 'uma avaliação só com medidas não muda o corpo');
  e.avaliacoes = [];
  assert.equal(L.corpoAtual(e), 'c4');
});

test('escolha de corpo adulterada é descartada', () => {
  const bom = { inicial: 'c4', avaliacao: 'x', gordura: 12, magra: 23 };
  assert.deepEqual(limparAvatar({ corpo: { ...bom, foto: 1 } }).corpo, bom);
  for (const ruim of [null, 'c4', [], { ...bom, inicial: 'c11' }, { ...bom, inicial: '"><b>' }, { ...bom, gordura: 'x' }, { ...bom, magra: null }, { ...bom, magra: NaN }]) assert.equal('corpo' in limparAvatar({ corpo: ruim }), false);
});

test('os 10 corpos têm as duas roupas, e nenhuma imagem sobra', () => {
  const nomes = [];
  for (let i = 1; i <= 10; i++) for (const roupa of Object.keys(OPCOES.roupa.itens)) nomes.push(imagemDoCorpo(`c${i}`, { roupa }));
  assert.deepEqual(readdirSync(new URL('icones/corpo/', raiz)).map(f => `icones/corpo/${f}`).sort(), nomes.sort());
});
