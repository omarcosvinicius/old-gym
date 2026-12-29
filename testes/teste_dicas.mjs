// Dicas de treino: quando aparecem, quando somem e o que as respostas mudam. Valores inventados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';
import { dicaDoDia, responderDica } from '../js/dicas.js';

const HOJE = '2026-12-29';
const dia = atras => L.somarDias(HOJE, -atras);

// treinos: [[dias atrás, carga, repetições de cada série]]
function comTreinos(treinos, ficha = {}) {
  const e = L.estadoInicial();
  const ex = L.adicionarExercicio(e, 'A', { nome: 'Remada', series: '3', repeticoes: '10', carga: '30', ...ficha });
  for (const [atras, carga, feitas] of treinos) L.registrarFeito(ex, dia(atras), [{ cargas: [carga], feitas }]);
  return e;
}
const ok3 = [[9, 30, [10, 10, 10]], [6, 30, [10, 10, 10]], [3, 30, [10, 10, 10]]];
const tipo = (e, hoje = HOJE) => dicaDoDia(e, hoje)?.tipo ?? null;

test('subir: 3 treinos seguidos cumpridos com a mesma carga, sem sugerir valor', () => {
  const d = dicaDoDia(comTreinos(ok3), HOJE);
  assert.equal(d.tipo, 'subir');
  assert.equal(d.treino, 'A');
  assert.match(d.motivo, /Remada: você cumpriu/);
  assert.match(d.texto, /próxima carga disponível/);
  assert.doesNotMatch(d.titulo + d.texto, /kg/);
  assert.equal(tipo(comTreinos(ok3.slice(1))), null, 'só 2 treinos');
  assert.equal(tipo(comTreinos([[9, 25, [10, 10, 10]], ...ok3.slice(1)])), null, 'carga mudou no meio');
  assert.equal(tipo(comTreinos([...ok3.slice(0, 2), [3, 30, [12, 10, 9]]])), null, 'uma série abaixo não é cumprir');
  assert.equal(tipo(comTreinos([...ok3.slice(0, 2), [3, 30, [10, 10]]], { series: '3' })), null, 'série a menos');
});

test('subir: some quando a ficha já subiu, sem carga, com dúvida na conversão ou parado há tempo', () => {
  assert.equal(tipo(comTreinos(ok3, { carga: '32' })), null);
  assert.equal(tipo(comTreinos(ok3.map(([d, , f]) => [d, null, f]), { carga: '' })), null);
  const duvida = comTreinos(ok3);
  duvida.treinos[0].exercicios[0].conferir = true;
  assert.equal(tipo(duvida), null);
  assert.equal(tipo(comTreinos(ok3.map(([d, c, f]) => [d + 30, c, f]))), null);
});

test('subir: na faixa de repetições, primeiro chega ao topo', () => {
  const faixa = { repeticoes: '8-10' };
  assert.match(dicaDoDia(comTreinos(ok3.map(([d, c]) => [d, c, [8, 8, 8]]), faixa), HOJE).texto, /chegar a 10 repetições/);
  assert.match(dicaDoDia(comTreinos(ok3, faixa), HOJE).texto, /^Tente a próxima carga/);
});

test('abaixo: 2 treinos seguidos, e vem antes das outras', () => {
  const ruim = [[6, 30, [10, 8, 7]], [3, 30, [9, 8, 7]]];
  const e = comTreinos(ruim);
  assert.equal(tipo(e), 'abaixo');
  assert.equal(tipo(comTreinos(ruim.slice(1))), null);
  assert.equal(tipo(comTreinos([ruim[0], [3, 30, [12, 10, 8]]])), null, 'o total compensou');
  assert.equal(tipo(comTreinos(ruim, { carga: '28' })), null, 'a ficha já baixou');
  const outro = L.adicionarExercicio(e, 'B', { nome: 'Rosca', series: '3', repeticoes: '10', carga: '30' });
  outro.historico = comTreinos(ok3).treinos[0].exercicios[0].historico;
  assert.equal(tipo(e), 'abaixo');
  assert.match(dicaDoDia(comTreinos([[6, null, [30, 30]], [3, null, [30, 30]]], { series: '2', repeticoes: '40s', carga: '' }), HOJE).texto, /Diminua um pouco o planejado/);
});

test('variar: 6 semanas igual, depois que a dica de subir já foi respondida', () => {
  const longo = [45, 38, 31, 24, 17, 10, 3].map(d => [d, 30, [10, 10, 10]]);
  const e = comTreinos(longo);
  assert.equal(tipo(e), 'subir');
  responderDica(e, dicaDoDia(e, HOJE), true, dia(1));
  assert.equal(tipo(e), 'variar');
  assert.match(dicaDoDia(e, HOJE).motivo, /há 6 semanas/);
  const curto = comTreinos(longo.slice(1));
  responderDica(curto, dicaDoDia(curto, HOJE), true, dia(1));
  assert.equal(tipo(curto), null);
});

test('massa magra: só quando a avaliação e as cargas caíram', () => {
  const montar = (cargas, pesoAgora, extra = {}) => {
    const e = comTreinos(cargas.map(([d, c]) => [d, c, [10, 10, 10]]), { carga: String(cargas.at(-1)[1]) });
    L.salvarAvaliacao(e, { data: dia(60), peso: 80, percGordura: 15 });
    L.salvarAvaliacao(e, { data: dia(2), peso: pesoAgora, percGordura: 15, ...extra });
    return e;
  };
  const caiu = [[50, 34], [25, 32], [3, 30]];
  const e = montar(caiu, 77);
  assert.equal(tipo(e), 'massa');
  assert.match(dicaDoDia(e, HOJE).motivo, /caiu 2,5 kg e a carga caiu em 1 exercício\./);
  assert.equal(tipo(montar(caiu, 80)), null, 'massa estável');
  assert.equal(tipo(montar([[50, 30], [25, 32], [3, 34]], 77)), null, 'cargas subiram');
  assert.equal(tipo(montar(caiu, 77, { percGordura: '', subescapular: 20, tricipital: 20, abdominal: 20, suprailiaca: 20 })), null, 'métodos diferentes');
  responderDica(e, dicaDoDia(e, HOJE), true, HOJE);
  assert.equal(tipo(e, dia(-30)), null, 'não repete para a mesma avaliação');
});

test('respostas: uma por dia, e o que não ajudou demora mais para voltar', () => {
  const e = comTreinos(ok3);
  const depois = n => { // o exercício continua sendo feito, do mesmo jeito
    const c = structuredClone(e);
    c.treinos[0].exercicios[0].historico = [9, 6, 3].map(d => ({ ...e.treinos[0].exercicios[0].historico[0], data: dia(d - n) }));
    return tipo(c, dia(-n));
  };
  const d = dicaDoDia(e, HOJE);
  responderDica(e, d, true, HOJE);
  assert.equal(tipo(e), null);
  assert.deepEqual([depois(20), depois(21)], [null, 'subir']);
  e.dicas.respostas = [];
  responderDica(e, d, false, HOJE);
  assert.deepEqual([depois(29), depois(30)], [null, 'subir']);
  e.dicas.respostas = [];
  responderDica(e, d, false, dia(40));
  responderDica(e, d, false, HOJE);
  assert.deepEqual([depois(59), depois(60)], [null, 'subir']);
});

test('desligar vale, vai para o backup e resiste a dados adulterados', () => {
  const e = comTreinos(ok3);
  e.dicas.ligadas = false;
  assert.equal(tipo(e), null);
  assert.equal(L.normalizarEstado(JSON.parse(JSON.stringify(e))).dicas.ligadas, false);
  const boa = { tipo: 'subir', ex: 'x1', data: HOJE, util: true };
  const ruins = [null, { ...boa, tipo: '<b>' }, { ...boa, ex: '"><img>' }, { ...boa, data: 'ontem' }, { ...boa, util: 'sim' }];
  assert.deepEqual(L.limparDicas({ respostas: [...ruins, { ...boa, extra: 1 }] }), { ligadas: true, respostas: [boa] });
  assert.equal(L.limparDicas({ respostas: Array(500).fill(boa) }).respostas.length, 60);
});
