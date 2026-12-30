// Séries, repetições e cargas: cadastro, conversão do texto antigo e comparação entre treinos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';
import * as S from '../js/series.js';
import { ajudaCompleta } from '../js/ajuda.js';

const antigo = (series, repeticoes, carga, mais = {}) => {
  const e = L.normalizarEstado({ versao: 3, treinos: [{ id: 'A', exercicios: [{ id: 'x1', nome: 'X', series, repeticoes, carga, ...mais }] }] });
  return e.treinos[0].exercicios;
};
const resumo = ex => [ex.tipo, ex.grupos.map(g => [S.textoGrupo(g), S.textoTecnica(g), S.textoCarga(g.cargas)].filter(Boolean).join(' @ ')).join(' | '), Boolean(ex.conferir)];

test('conversão: o que está claro vira o formato novo sem perguntar', () => {
  for (const [entrada, esperado] of [
    [['6', '2-14/1-9/3-6', '30/35/45'], ['total', '2 × 14 @ 30 kg | 1 × 9 @ 35 kg | 3 × 6 @ 45 kg', false]],
    [['5', '3-14/2-6', '16/18'], ['total', '3 × 14 @ 16 kg | 2 × 6 @ 18 kg', false]],
    [['3', '10+10', '20/15'], ['total', '3 × 10+10 @ drop-set @ 20 + 15 kg', false]],
    [['3', '15"+12', '35'], ['total', '3 × 15s + 12 @ isometria @ 35 kg', false]],
    [['3', '1min15', ''], ['sem', '3 × 1min15s', false]],
    [['', '20 minutos', ''], ['sem', '1 × 20min', false]],
    [['3', '40 segundos', ''], ['sem', '3 × 40s', false]],
    [['3', '8-10', '22,5 kg cada lado'], ['lado', '3 × 8 a 10 @ 22,5 kg', false]],
    [['3', '12', '10kg cada mão'], ['halter', '3 × 12 @ 10 kg', false]],
    [['3', '12/10/8', '20/22/24 kg'], ['total', '1 × 12 @ 20 kg | 1 × 10 @ 22 kg | 1 × 8 @ 24 kg', false]],
    [['4', '', ''], ['total', '4 séries', false]],
    [['3', '15', 'peso do corpo'], ['sem', '3 × 15', false]],
  ]) assert.deepEqual(resumo(antigo(...entrada)[0]), esperado, entrada.join(' ; '));
  const obs = 'Cluster de 3 séries de 5 repetições com 15s de intervalo.';
  assert.deepEqual(resumo(antigo('5', '2-10/3Cluster', '40/50', { obs })[0]), ['total', '2 × 10 @ 40 kg | 3 × 5+5+5 @ cluster, 15s @ 50 kg', false]);
});

test('conversão: na dúvida pede conferência e guarda o texto antigo', () => {
  assert.deepEqual(resumo(antigo('3', '10', '14/14')[0]), ['lado', '3 × 10 @ 14 kg', true], 'lado ou halter?');
  assert.deepEqual(resumo(antigo('6', '2-14/3-9', '30-30/35-35')[0]), ['lado', '2 × 14 @ 30 kg | 3 × 9 @ 35 kg', true], 'a soma não bate');
  for (const [s, r, c] of [['3', '10', '2 anilhas de 20'], ['3', '10', '40 lb'], ['3', '10', '20/22/24 kg'], ['3', 'até a falha', '20'], ['3-4', '10', '20'], ['3', '10-8', '20'], ['3', '10', '1,2,3']]) {
    const [ex] = antigo(s, r, c);
    assert.equal(ex.conferir, true, `${s} ; ${r} ; ${c}`);
    assert.deepEqual(ex.antigo, { series: s, repeticoes: r, carga: c });
  }
  assert.equal(antigo('3', '10', '2 anilhas de 20')[0].grupos[0].cargas[0], null, 'não inventa a carga');
  assert.equal(antigo('999', '99999', '5')[0].conferir, true);
});

test('conversão: bi-set vira dois exercícios ligados, iguais em todos os aparelhos', () => {
  const exs = antigo('3', '10', '18-18/14-14', { nome: 'Supino + Crucifixo', historico: [{ data: '2026-12-20', carga: '16-16/11-11' }] });
  assert.deepEqual(exs.map(x => [x.id, x.nome, x.junto, ...resumo(x)]), [
    ['x1', 'Supino', true, 'lado', '3 × 10 @ 18 kg', true], ['x1b', 'Crucifixo', undefined, 'lado', '3 × 10 @ 14 kg', true]]);
  assert.deepEqual(exs.map(x => x.historico[0].grupos[0].cargas[0]), [16, 11]);
  assert.equal(antigo('3', '10', '20', { nome: 'Agachamento + salto' }).length, 1, 'sem duas cargas, continua um só');
});

test('conversão: histórico não inventa repetições, e normalizar de novo não muda nada', () => {
  const [ex] = antigo('5', '3-14/2-6', '16/18', { historico: [{ data: '2026-12-01', carga: '15/17' }, { data: '2026-12-05', carga: 'elástico' }, { data: '2026-12-08', pulado: true }] });
  assert.deepEqual(ex.historico, [
    { data: '2026-12-01', grupos: [{ alvo: '14', cargas: [15] }, { alvo: '6', cargas: [17] }] },
    { data: '2026-12-05', carga: 'elástico' }, { data: '2026-12-08', pulado: true }]);
  const e = L.normalizarEstado({ versao: 3, treinos: [{ id: 'A', exercicios: [{ id: 'x', ...ex, grupos: undefined, nome: 'A + B', series: '3', repeticoes: '10', carga: '5-5/6-6' }] }] });
  assert.deepEqual(L.normalizarEstado(structuredClone(e)), e);
});

test('formulário: ida e volta e mensagens de erro', () => {
  for (const l of [
    { series: '3', reps: '8-10', carga: '22,5', tecnica: 'normal', extra: '' }, { series: '4', reps: '', carga: '', tecnica: 'normal', extra: '' },
    { series: '3', reps: '10+10', carga: '20+17,5', tecnica: 'drop', extra: '' }, { series: '2', reps: '5+5+5', carga: '50', tecnica: 'cluster', extra: '10' },
    { series: '4', reps: '10', carga: '70', tecnica: 'isometria', extra: '15' }, { series: '3', reps: '1min45s', carga: '', tecnica: 'tempo', extra: '' },
  ]) assert.deepEqual(S.paraLinha(S.lerLinha(l)), l);
  assert.equal(S.lerLinha({ series: '3', reps: '90', carga: '', tecnica: 'tempo' }).segundos, 90);
  for (const [l, erro] of [
    [{ series: '', reps: '10' }, /quantas séries/], [{ series: '21', reps: '10' }, /1 a 20/], [{ series: '3', reps: '10-8' }, /maior/], [{ series: '3', reps: 'x' }, /Repetições/],
    [{ series: '3', reps: '10', carga: '14/14' }, /Carga inválida/], [{ series: '3', reps: '10', carga: '-5' }, /Carga inválida/],
    [{ series: '3', reps: '10', tecnica: 'drop' }, /separe/], [{ series: '3', reps: '10+10', carga: '20', tecnica: 'drop' }, /cada parte/],
    [{ series: '3', reps: '4+4', tecnica: 'cluster', extra: '' }, /pausa/], [{ series: '3', reps: 'x', tecnica: 'tempo' }, /tempo/], [{ series: '3', reps: '5000' }, /grande demais/],
  ]) assert.throws(() => S.lerLinha(l), erro, JSON.stringify(l));
});

const dia = (cargas, feitas, tipo = 'total', alvo = '8') => ({ alvo, tipo, cargas, feitas });
test('comparação entre dois treinos', () => {
  const base = dia([24], [8, 8]);
  for (const [agora, esperado] of [
    [dia([26], [8, 8]), 'subiu'], [dia([24], [8, 9]), 'mais'], [dia([24], [8, 8]), 'igual'], [dia([26], [8, 6]), 'misto'], [dia([22], [10, 10]), 'misto'],
    [dia([24], [8, 6]), 'abaixo'], [dia([22], [8, 8]), 'abaixo'], [dia([24], [8]), 'igual'], [dia([24], [8, 8, 8]), 'igual'], [dia([48], [8, 8], 'lado'), 'neutro'], [dia([null], [8, 8]), 'neutro'],
  ]) assert.equal(S.comparar(base, agora).resultado, esperado, JSON.stringify(agora));
  assert.equal(S.comparar(base, dia([26], [6, 6])).texto, 'Mais carga, menos repetições');
  assert.equal(S.comparar(dia([20, 15], [[10, 10]]), dia([20, 17], [[10, 10]])).resultado, 'subiu');
  assert.equal(S.comparar(dia([20, 15], [[10, 10]]), dia([22, 13], [[10, 10]])).resultado, 'misto');
  assert.equal(S.comparar(dia([null], [60], 'sem', 't'), dia([null], [70], 'sem', 't')).texto, 'Mais tempo');
  assert.equal(S.comparar({ alvo: '8', cargas: [20] }, base).resultado, 'subiu', 'registro antigo, sem repetições: compara só a carga');
});

function comSupino() {
  const e = L.estadoInicial();
  const ex = L.adicionarExercicio(e, 'A', { nome: 'Supino', tipo: 'halter', grupos: [S.lerLinha({ series: '2', reps: '12', carga: '26' }), S.lerLinha({ series: '2', reps: '8', carga: '28' })] });
  return { e, ex };
}

test('ajuste do dia: registra o que foi feito, não muda a ficha e pergunta só o que passou', () => {
  const { e, ex } = comSupino();
  const a = L.iniciarAndamento('A', '2026-12-28');
  L.ajustarHoje(a, ex, 0, { serie: 1, feita: 10 });
  L.ajustarHoje(a, ex, 1, { cargas: [30] });
  L.definirSituacao(a, ex.id, 'feito');
  const volta = L.normalizarAndamento(JSON.parse(JSON.stringify(a)), e);
  assert.deepEqual(volta, a, 'fechar o app não perde o ajuste');
  const acima = L.concluirAndamento(e, a);
  assert.deepEqual(ex.historico, [{ data: '2026-12-28', tipo: 'halter', grupos: [{ alvo: '12', cargas: [26], feitas: [12, 10] }, { alvo: '8', cargas: [30], feitas: [8, 8] }] }]);
  assert.deepEqual(ex.grupos.map(g => g.cargas[0]), [26, 28], 'a ficha só muda se a pessoa quiser');
  assert.deepEqual(acima.map(x => [x.grupo, x.de.cargas, x.para.cargas]), [[1, [28], [30]]]);
  L.atualizarFicha(e, 'A', [...acima, { ...acima[0], alvo: '99' }, { ...acima[0], exId: 'sumiu' }]);
  assert.deepEqual(ex.grupos.map(g => g.cargas[0]), [26, 30]);
  assert.deepEqual(L.normalizarEstado(JSON.parse(JSON.stringify(e))), e);

  const b = L.iniciarAndamento('A', '2026-12-30');
  L.ajustarHoje(b, ex, 1, { cargas: [20] });
  L.definirSituacao(b, ex.id, 'feito');
  assert.deepEqual(L.concluirAndamento(e, b).map(x => [x.para.cargas, x.menor]), [[[20], true]], 'carga menor também pergunta, marcada como menor');
  assert.deepEqual(L.mudancasDoDia(e, 'A', '2026-12-30').length, 1, 'dá para perguntar de novo depois');
  assert.deepEqual(L.mudancasDoDia(e, 'Z', '2026-12-30'), []);
  const c = L.iniciarAndamento('A', '2026-12-31');
  L.ajustarHoje(c, ex, 1, { cargas: [null] });
  L.definirSituacao(c, ex.id, 'feito');
  assert.deepEqual(L.concluirAndamento(e, c), [], 'carga apagada no dia não apaga a da ficha');
  L.editarExercicio(e, 'A', ex.id, { ...ex, grupos: [ex.grupos[0]] });
  assert.deepEqual(L.normalizarAndamento({ ...b, situacao: {} }, e).hoje, {}, 'a ficha mudou: o ajuste antigo não serve');
});

test('ajuste adulterado é descartado', () => {
  const { e, ex } = comSupino();
  const base = { treino: 'A', data: '2026-12-28', situacao: {} };
  for (const ruim of ['x', [], [{ cargas: [1], feitas: ['<b>', 1] }, { cargas: [1], feitas: [1, 1] }], [{ cargas: [1], feitas: [[1], 1] }, { cargas: [1], feitas: [1, 1] }]]) {
    assert.deepEqual(L.normalizarAndamento({ ...base, hoje: { [ex.id]: ruim } }, e).hoje, {});
  }
});

test('evolução: grupo com grupo, do mais novo para o mais antigo, com a frase do último treino', () => {
  const { ex } = comSupino();
  assert.equal(S.resumoEvolucao(ex), null);
  L.registrarFeito(ex, '2026-12-20');
  assert.equal(S.resumoEvolucao(ex), null, 'um treino só não tem com o que comparar');
  L.registrarFeito(ex, '2026-12-28', [{ cargas: [26], feitas: [12, 12] }, { cargas: [30], feitas: [8, 8] }]);
  const ev = S.evolucao(ex);
  assert.deepEqual(ev.map(g => [g.alvo, g.dias.map(d => d.resultado)]), [['12', ['igual', 'primeiro']], ['8', ['subiu', 'primeiro']]]);
  assert.deepEqual(S.resumoEvolucao(ex), { titulo: 'Evoluiu nas séries de 8', detalhe: 'De 28 para 30 kg em cada halter nas séries de 8.' });
  L.registrarFeito(ex, '2026-12-30', [{ cargas: [26], feitas: [12, 9] }, { cargas: [30], feitas: [8, 8] }]);
  assert.equal(S.resumoEvolucao(ex).titulo, 'Abaixo do último treino');
  assert.deepEqual(S.pontosDeCarga(ex).map(p => p.valor), [28, 30, 30]);
  ex.tipo = 'total';
  L.registrarFeito(ex, '2026-12-31', [{ cargas: [44], feitas: [12, 12] }, { cargas: [52], feitas: [8, 8] }]);
  assert.equal(S.resumoEvolucao(ex), null, 'mudar o jeito de anotar não é evolução');
  assert.deepEqual(S.pontosDeCarga(ex).map(p => p.valor), [52]);
});

test('dois grupos iguais no mesmo exercício não se misturam', () => {
  const g = S.lerLinha({ series: '2', reps: '10', carga: '20' });
  assert.deepEqual(S.alvos([g, g]), ['10', '10#2']);
  assert.equal(S.nomeDoAlvo('10#2'), 'séries de 10 (2º grupo)');
  assert.equal(S.nomeDoAlvo('d10+10'), 'drop-set de 10+10');
  assert.equal(S.nomeDoAlvo('i10+8-12'), 'isometria de 10s + 8 a 12');
});

test('bi-set: ligar, mover e excluir sem juntar quem não era do par', () => {
  const e = L.estadoInicial();
  const [a, b, c] = ['A', 'B', 'C'].map(nome => L.adicionarExercicio(e, 'A', { nome }));
  const t = e.treinos[0];
  const blocos = () => L.emBlocos(t.exercicios).map(x => x.map(y => y.nome).join('')).join('|');
  assert.equal(L.alternarJunto(e, 'A', c.id), false, 'o último não tem próximo');
  L.alternarJunto(e, 'A', a.id);
  assert.equal(blocos(), 'AB|C');
  L.moverExercicio(e, 'A', a.id, 1);
  assert.equal(blocos(), 'BA|C', 'trocar a ordem dentro do par mantém o par');
  L.moverExercicio(e, 'A', c.id, -1);
  assert.equal(blocos(), 'B|C|A', 'entrar no meio desfaz');
  L.alternarJunto(e, 'A', b.id); L.alternarJunto(e, 'A', c.id);
  assert.equal(blocos(), 'BCA');
  L.removerExercicio(e, 'A', c.id);
  assert.equal(blocos(), 'B|A');
  L.alternarJunto(e, 'A', b.id);
  L.removerExercicio(e, 'A', a.id);
  assert.equal(t.exercicios[0].junto, undefined);
  assert.equal(L.normalizarEstado({ treinos: [{ id: 'A', exercicios: [{ nome: 'x', junto: true }] }] }).treinos[0].exercicios[0].junto, undefined);
});

test('dados adulterados não passam: técnica, tipo e alvo vão para o HTML', () => {
  const [ex] = L.normalizarEstado({ versao: 4, treinos: [{ id: 'A', exercicios: [{
    nome: 'X', tipo: '<img>', grupos: [{ series: 3, tecnica: '<b>', reps: [1], cargas: [1] }, { series: '3', tecnica: 'normal', reps: [8], cargas: [1] }, { series: 2, tecnica: 'normal', reps: [8], cargas: ['<b>'] }, null],
    historico: [{ data: '2026-12-01', tipo: '__proto__', grupos: [{ alvo: '<b>', cargas: [1] }, { alvo: '8', cargas: [5], feitas: ['<b>'] }] }, { data: '2026-12-02', grupos: 'x' }],
  }] }] }).treinos[0].exercicios;
  assert.equal(ex.tipo, 'total');
  assert.deepEqual(ex.grupos, [{ series: 2, tecnica: 'normal', reps: [8], max: null, cargas: [null], segundos: null }]);
  assert.deepEqual(ex.historico, [{ data: '2026-12-01', grupos: [{ alvo: '8', cargas: [5] }] }]);
});

test('ajuda: cobre as técnicas e não usa estilo embutido', () => {
  const html = ajudaCompleta();
  for (const t of ['Drop-set', 'Cluster', 'Isometria', 'Por tempo', 'Bi-set', 'Cada lado', 'Cada halter', 'Conferir', 'No smartwatch', 'Pronto para evoluir', 'Excluir minha conta']) assert.ok(html.includes(t), t);
  assert.doesNotMatch(html, /style=|undefined/);
});

test('dois anos de treino cabem no limite do banco (2 MB)', () => {
  const e = L.estadoInicial();
  for (const id of ['A', 'B', 'C']) for (let i = 0; i < 10; i++) {
    const ex = L.adicionarExercicio(e, id, { nome: 'Exercício de nome comprido', series: '6', repeticoes: '2-14/1-9/3-6', carga: '30,5/35,5/45,5' });
    for (let d = 0; d < 100; d++) L.registrarFeito(ex, L.somarDias('2026-01-01', d * 7));
  }
  assert.ok(JSON.stringify(e).length * 4 / 3 < 2_000_000, `${JSON.stringify(e).length}`);
});
