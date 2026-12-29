// Tela de bloqueio: o texto dos cartões e o "Concluir" tratado no sw.js, com navegador simulado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as L from '../js/logica.js';
import { cartoes } from '../js/bloqueio.js';

function treino() {
  const e = L.estadoInicial();
  const novo = (nome, series, repeticoes, carga, obs = '') => L.adicionarExercicio(e, 'A', { nome, series, repeticoes, carga, obs });
  const exs = [novo('Supino', '5', '3-14/2-6', '16/18', 'Máquina 7'), novo('Rosca', '3', '10', '14 kg cada halter'), novo('Corda', '3', '12', '30'), novo('Prancha', '3', '40s', '')];
  L.alternarJunto(e, 'A', exs[1].id);
  return { e, exs, a: L.iniciarAndamento('A', '2026-12-29') };
}

test('cartões: atual, próximo, bi-set, carga de hoje e fim', () => {
  const { e, exs, a } = treino();
  L.ajustarHoje(a, exs[0], 1, { cargas: [20] });
  assert.deepEqual(cartoes(e, a).map(c => [c.ids.length, c.titulo, c.opcoes.body]), [
    [1, 'Supino', '3 × 14, 16 kg | 2 × 6, 20 kg\nPróximo: Rosca + Corda\nMáquina 7'],
    [2, 'Rosca + Corda', 'Rosca: 3 × 10, 14 kg em cada halter\nCorda: 3 × 12, 30 kg\nPróximo: Prancha'],
    [1, 'Prancha', '3 × 40s\nÚltimo exercício'],
    [0, 'Treino A: tudo feito', 'Toque para abrir o app e concluir o treino.'],
  ]);
  L.definirSituacao(a, exs[0].id, 'feito');
  L.definirSituacao(a, exs[1].id, 'pulado');
  assert.deepEqual(cartoes(e, a).map(c => c.titulo), ['Corda', 'Prancha', 'Treino A: tudo feito']);
});

function abrirSw() {
  const ouvintes = {}, avisos = [], recados = new Map(), mensagens = [], abertas = [];
  const paginas = [{ postMessage: m => mensagens.push(m), focus: () => abertas.push('foco') }];
  const self = {
    addEventListener: (t, f) => { ouvintes[t] = f; }, location: { origin: 'https://x' },
    registration: { showNotification: async (titulo, o) => avisos.push({ titulo, ...o }) },
    clients: { matchAll: async () => paginas, openWindow: async u => abertas.push(u) },
  };
  const caches = { open: async () => ({ put: async (k, r) => recados.set(k, JSON.parse(await r.text())) }) };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { self, caches, Response, Request: class {}, fetch: null });
  const disparar = async (tipo, e) => { let p; ouvintes[tipo]({ ...e, waitUntil: x => { p = x; } }); await p; };
  return { avisos, recados, mensagens, abertas, paginas, disparar };
}

test('concluir pela notificação avança sem a página e deixa o recado', async () => {
  const { e, exs, a } = treino();
  const sw = abrirSw();
  const lista = cartoes(e, a);
  sw.avisos.push({ titulo: lista[0].titulo, ...lista[0].opcoes, data: { treino: 'A', data: a.data, cartoes: lista } }); // o que a página mostra
  for (let i = 0; i < 4; i++) await sw.disparar('notificationclick', { action: 'concluir', notification: sw.avisos.at(-1) });
  assert.deepEqual(sw.avisos.map(n => n.titulo), ['Supino', 'Rosca + Corda', 'Prancha', 'Treino A: tudo feito'], 'no fim, concluir não faz nada');
  assert.deepEqual(sw.avisos.map(n => n.actions.length), [1, 1, 1, 0]);
  assert.ok(sw.avisos.every(n => n.tag === 'treino' && n.silent));
  assert.deepEqual([...sw.recados.values()].map(r => r.id), exs.map(x => x.id));
  assert.equal(sw.mensagens.length, 3);
});

test('tocar na notificação abre o app', async () => {
  const sw = abrirSw();
  await sw.disparar('notificationclick', { action: '', notification: {} });
  sw.paginas.length = 0;
  await sw.disparar('notificationclick', { action: '', notification: {} });
  assert.deepEqual(sw.abertas, ['foco', './']);
});
