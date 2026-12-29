// Avatar: limpeza das escolhas, dados antigos e imagens de cada opção.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as L from '../js/logica.js';
import { OPCOES, CATEGORIAS, AVATAR_PADRAO, limparAvatar, partesDoAvatar } from '../js/avatar.js';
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
  for (const f of ['avatar', 'avatar-partes']) assert.ok(sw.includes(`'./js/${f}.js'`), f);
});
