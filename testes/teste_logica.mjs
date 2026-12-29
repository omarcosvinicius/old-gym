// Rodar: node --test testes/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';
import { graficoLinha } from '../js/grafico.js';

test('estado inicial tem os treinos A, B e C vazios', () => {
  const e = L.estadoInicial();
  assert.deepEqual(e.treinos.map(t => t.id), ['A', 'B', 'C']);
  assert.ok(e.treinos.every(t => t.exercicios.length === 0));
  assert.deepEqual(e.registros, {});
  assert.deepEqual(e.avaliacoes, []);
});

test('parseNumero aceita vírgula e recusa texto', () => {
  assert.equal(L.parseNumero('12,5'), 12.5);
  assert.equal(L.parseNumero(' 80 '), 80);
  assert.equal(L.parseNumero('80.4'), 80.4);
  assert.equal(L.parseNumero(''), null);
  assert.equal(L.parseNumero('abc'), null);
  assert.equal(L.parseNumero('1,2,3'), null);
  assert.equal(L.parseNumero(undefined), null);
  assert.equal(L.paraCampo(12.5), '12,5');
  assert.equal(L.paraCampo(null), '');
});

test('exercícios: adicionar, editar, mover, remover', () => {
  const e = L.estadoInicial();
  const a = L.adicionarExercicio(e, 'A', { nome: ' Supino reto ', series: '4', repeticoes: '10', obs: 'descer devagar' });
  const b = L.adicionarExercicio(e, 'A', { nome: 'Crucifixo', series: 3, repeticoes: '12' });
  assert.equal(a.nome, 'Supino reto');
  assert.equal(b.grupos[0].series, 3);
  assert.equal(L.descricaoSeries(a), '4 × 10');

  L.editarExercicio(e, 'A', a.id, { nome: 'Supino inclinado', series: '4', repeticoes: '8-12', carga: '20 kg', obs: 'banco 3' });
  const ed = e.treinos[0].exercicios[0];
  assert.equal(ed.id, a.id);
  assert.equal(ed.obs, 'banco 3');
  assert.equal(L.descricaoSeries(ed), '4 × 8 a 12');

  assert.equal(L.moverExercicio(e, 'A', a.id, -1), false);
  assert.equal(L.moverExercicio(e, 'A', a.id, 1), true);
  assert.deepEqual(e.treinos[0].exercicios.map(x => x.nome), ['Crucifixo', 'Supino inclinado']);

  L.removerExercicio(e, 'A', b.id);
  assert.deepEqual(e.treinos[0].exercicios.map(x => x.nome), ['Supino inclinado']);
  assert.equal(e.treinos[1].exercicios.length, 0, 'não mexe no treino B');

  assert.throws(() => L.adicionarExercicio(e, 'A', { nome: '   ' }), /nome/);
  assert.throws(() => L.adicionarExercicio(e, 'D', { nome: 'x' }), /não existe/);
});

test('foco do treino', () => {
  const e = L.estadoInicial();
  L.definirFoco(e, 'B', '  Costas e bíceps ');
  assert.equal(L.acharTreino(e, 'B').foco, 'Costas e bíceps');
});

test('datas', () => {
  assert.equal(L.dataISO(new Date(2026, 11, 8, 23, 30)), '2026-12-08', 'usa a data local, não UTC');
  assert.equal(L.dataValida('2026-02-30'), false);
  assert.equal(L.dataValida('2028-02-29'), true);
  assert.equal(L.dataValida('08/12/2026'), false);
  assert.equal(L.dataBR('2026-12-08'), '08/12/2026');
  assert.deepEqual(L.mudarMes(2026, 12, 1), { ano: 2027, mes: 1 });
  assert.deepEqual(L.mudarMes(2026, 1, -1), { ano: 2025, mes: 12 });
});

test('grade do mês começa no dia da semana certo', () => {
  const dez = L.gradeDoMes(2026, 12); // 01/12/2026 é terça
  assert.equal(dez[0], null);
  assert.equal(dez[1], null);
  assert.deepEqual(dez[2], { dia: 1, data: '2026-12-01' });
  assert.equal(dez.length, 2 + 31);
  const fev = L.gradeDoMes(2028, 2); // bissexto
  assert.equal(fev.filter(Boolean).length, 29);
});

test('calendário: marcar, trocar, desmarcar e resumo do mês', () => {
  const e = L.estadoInicial();
  L.marcarDia(e, '2026-12-01', 'A');
  L.marcarDia(e, '2026-12-02', 'B');
  L.marcarDia(e, '2026-12-03', 'C');
  L.marcarDia(e, '2026-12-04', 'A');
  L.marcarDia(e, '2026-11-30', 'A');
  L.marcarDia(e, '2026-12-04', 'B'); // trocou
  assert.deepEqual(L.resumoMes(e, 2026, 12), { A: 1, B: 2, C: 1, total: 4 });
  L.marcarDia(e, '2026-12-03', null);
  assert.deepEqual(L.resumoMes(e, 2026, 12), { A: 1, B: 2, C: 0, total: 3 });
  assert.deepEqual(L.resumoMes(e, 2026, 11), { A: 1, B: 0, C: 0, total: 1 });
  assert.throws(() => L.marcarDia(e, '2026-12-05', 'X'), /não existe/);
  assert.throws(() => L.marcarDia(e, '2026-13-01', 'A'), /Data inválida/);
});

test('composição corporal pelo protocolo de Faulkner', () => {
  // soma = 10 + 12 + 15 + 14 = 51 -> 51 × 0,153 + 5,783 = 13,586 -> 13,6 %
  const c = L.calcularComposicao({ peso: 80, subescapular: 10, tricipital: 12, abdominal: 15, suprailiaca: 14 });
  assert.equal(c.somaDobras, 51);
  assert.equal(c.percFaulkner, 13.6);
  assert.equal(c.percGordura, 13.6);
  assert.equal(c.pesoGordo, 10.9);  // 80 × 13,6% = 10,88
  assert.equal(c.massaMagra, 69.1); // 80 − 10,88 = 69,12
});

test('% de gordura digitado (da academia) prevalece sobre o cálculo', () => {
  const c = L.calcularComposicao({ peso: 80, subescapular: 10, tricipital: 12, abdominal: 15, suprailiaca: 14, percGordura: 20 });
  assert.equal(c.percFaulkner, 13.6);
  assert.equal(c.percGordura, 20);
  assert.equal(c.pesoGordo, 16);
  assert.equal(c.massaMagra, 64);
});

test('sem todas as dobras não calcula', () => {
  const c = L.calcularComposicao({ peso: 80, subescapular: 10, tricipital: 12 });
  assert.equal(c.somaDobras, null);
  assert.equal(c.percGordura, null);
  assert.equal(c.pesoGordo, null);
  assert.equal(c.massaMagra, null);
});

test('avaliações: salvar, editar, ordenar, comparar e excluir', () => {
  const e = L.estadoInicial();
  assert.throws(() => L.salvarAvaliacao(e, { peso: '80' }), /data/);

  const a1 = L.salvarAvaliacao(e, { data: '2026-09-01', peso: '82,4', cintura: '90', percGordura: '', obs: ' ok ' });
  const a2 = L.salvarAvaliacao(e, { data: '2026-12-01', peso: '80', cintura: '87,5' });
  assert.equal(a1.peso, 82.4);
  assert.equal(a1.obs, 'ok');
  assert.equal('percGordura' in a1, false, 'campo vazio não é gravado');

  assert.deepEqual(L.avaliacoesOrdenadas(e).map(a => a.data), ['2026-12-01', '2026-09-01']);
  assert.equal(L.avaliacaoAnterior(e, a2.id).id, a1.id);
  assert.equal(L.avaliacaoAnterior(e, a1.id), null);

  const linhas = L.linhasComparacao(a2, a1);
  const peso = linhas.find(l => l.chave === 'peso');
  const cintura = linhas.find(l => l.chave === 'cintura');
  assert.equal(peso.diferenca, -2.4);
  assert.equal(cintura.diferenca, -2.5);
  assert.equal(linhas.find(l => l.chave === 'torax').diferenca, null);
  assert.equal(linhas.length, 2 + 4 + 4 + 10);

  L.salvarAvaliacao(e, { id: a2.id, data: '2026-12-02', peso: '79' });
  assert.equal(e.avaliacoes.length, 2, 'editar não duplica');
  assert.equal(e.avaliacoes.find(a => a.id === a2.id).peso, 79);

  L.removerAvaliacao(e, a1.id);
  assert.deepEqual(e.avaliacoes.map(a => a.id), [a2.id]);
});

test('backup: ida e volta preserva tudo', () => {
  const e = L.estadoInicial();
  L.definirFoco(e, 'A', 'Peito');
  L.adicionarExercicio(e, 'A', { nome: 'Supino', series: '4', repeticoes: '10', obs: 'x' });
  L.marcarDia(e, '2026-12-08', 'A');
  L.salvarAvaliacao(e, { data: '2026-12-01', peso: '80', subescapular: '10', tricipital: '12', abdominal: '15', suprailiaca: '14', percGordura: '13,6' });
  const volta = L.normalizarEstado(JSON.parse(JSON.stringify(e)));
  assert.deepEqual(volta, e);
});

test('backup inválido ou com lixo', () => {
  assert.throws(() => L.normalizarEstado(null), /inválido/);
  assert.throws(() => L.normalizarEstado({ foo: 1 }), /inválido/);
  const limpo = L.normalizarEstado({
    treinos: [{ id: 'A', exercicios: [{ nome: '' }, { nome: 'Agachamento' }] }, { id: 'Z', exercicios: [{ nome: 'x' }] }],
    registros: { '2026-12-01': 'A', '2026-12-02': 'Z', 'ontem': 'B' },
    avaliacoes: [{ peso: 80 }, { data: '2026-12-01', peso: 'abc', cintura: 88 }],
  });
  assert.deepEqual(limpo.treinos.map(t => t.exercicios.length), [1, 0, 0]);
  assert.deepEqual(limpo.registros, { '2026-12-01': 'A' });
  assert.equal(limpo.avaliacoes.length, 1);
  assert.equal('peso' in limpo.avaliacoes[0], false);
  assert.equal(limpo.avaliacoes[0].cintura, 88);
});

test('dados da versão 1 continuam abrindo', () => {
  const e = L.normalizarEstado({
    versao: 1, treinos: [{ id: 'A', foco: 'Peito', exercicios: [{ id: 'x1', nome: 'Supino', series: '4', carga: '20 kg' }] }],
    registros: { '2026-12-01': 'A' }, avaliacoes: [],
  });
  assert.equal(e.versao, L.VERSAO);
  assert.deepEqual(e.dicas, { ligadas: true, respostas: [] });
  assert.equal(e.meta, 3);
  assert.equal(e.descanso, 60);
  assert.deepEqual(e.treinos.map(t => t.id), ['A', 'B', 'C']);
  assert.deepEqual(e.treinos[0].exercicios[0].historico, []);
  assert.throws(() => L.normalizarEstado({ ...e, versao: L.VERSAO + 1 }), /mais nova/);
});

test('dados da versão 2 viram a versão atual sem perder nada', () => {
  const v2 = {
    versao: 2, descanso: 90, registros: { '2026-12-01': 'D' }, avaliacoes: [{ id: 'a1', data: '2026-12-01', peso: 80, obs: '' }],
    treinos: ['A', 'B', 'C', 'D'].map(id => ({ id, foco: 'f' + id, exercicios: [{ id: 'x' + id, nome: 'Supino', series: '4', repeticoes: '10', carga: '20 kg', obs: '', historico: [{ data: '2026-12-01', carga: '18 kg' }] }] })),
  };
  const grupos = [{ series: 4, tecnica: 'normal', reps: [10], max: null, cargas: [20], segundos: null }];
  assert.deepEqual(L.normalizarEstado(structuredClone(v2)), { ...v2, versao: L.VERSAO, meta: 3, dicas: { ligadas: true, respostas: [] }, avatar: null,
    treinos: v2.treinos.map(t => ({ ...t, exercicios: [{ id: 'x' + t.id, nome: 'Supino', tipo: 'total', grupos, obs: '', antigo: { series: '4', repeticoes: '10', carga: '20 kg' },
      historico: [{ data: '2026-12-01', grupos: [{ alvo: '10', cargas: [18] }] }] }] })) });
});

test('meta semanal: de 1 a 7, e o resto vira 3', () => {
  const e = L.estadoInicial();
  L.definirMeta(e, '5');
  assert.equal(L.normalizarEstado(structuredClone(e)).meta, 5);
  for (const ruim of [0, 8, 2.5, 'x', null, '<b>']) { L.definirMeta(e, ruim); assert.equal(e.meta, 3); }
});

test('treinos D a F: criar, usar, excluir e manter o calendário', () => {
  const e = L.estadoInicial();
  assert.equal(L.temConteudo(e), false);
  assert.equal(L.adicionarTreino(e), 'D');
  assert.equal(L.temConteudo(e), true);
  assert.equal(L.adicionarTreino(e), 'E');
  L.adicionarExercicio(e, 'D', { nome: 'Remada' });
  L.marcarDia(e, '2026-12-05', 'D');
  assert.deepEqual(L.normalizarEstado(JSON.parse(JSON.stringify(e))), e);
  L.removerTreino(e, 'D');
  assert.deepEqual(e.treinos.map(t => t.id), ['A', 'B', 'C', 'E']);
  assert.deepEqual(L.resumoMes(e, 2026, 12), { A: 0, B: 0, C: 0, D: 1, E: 0, total: 1 });
  assert.equal(L.normalizarEstado(e).registros['2026-12-05'], 'D');
  assert.equal(L.adicionarTreino(e), 'D');
  assert.deepEqual(e.treinos.map(t => t.id), ['A', 'B', 'C', 'D', 'E']);
  assert.equal(L.adicionarTreino(e), 'F');
  assert.equal(L.adicionarTreino(e), null);
  assert.throws(() => L.removerTreino(e, 'A'), /não pode/);
});

test('modo treino: concluir, pular, desfazer e guardar o histórico', () => {
  const e = L.estadoInicial();
  const s = L.adicionarExercicio(e, 'A', { nome: 'Supino', series: '2', repeticoes: '8', carga: '20 kg' });
  const p = L.adicionarExercicio(e, 'A', { nome: 'Alongar', series: '1' });
  const c = L.adicionarExercicio(e, 'A', { nome: 'Corda', series: '3', repeticoes: '12', carga: '10' });
  const a = L.iniciarAndamento('A', '2026-12-28');
  assert.deepEqual(L.progresso(e, a), { total: 3, feitos: 0, pulados: 0, faltam: 3 });
  L.definirSituacao(a, s.id, 'pulado');
  L.definirSituacao(a, s.id, null);
  assert.equal(L.progresso(e, a).faltam, 3, 'desfazer volta a ficar por fazer');
  L.definirSituacao(a, s.id, 'feito');
  L.definirSituacao(a, p.id, 'feito');
  L.definirSituacao(a, c.id, 'pulado');
  assert.deepEqual(L.progresso(e, a), { total: 3, feitos: 2, pulados: 1, faltam: 0 });
  L.concluirAndamento(e, a);
  assert.equal(e.registros['2026-12-28'], 'A');
  assert.equal(L.ultimoDia(e, 'A'), '2026-12-28');
  assert.equal(L.ultimoDia(e, 'B'), null);
  assert.deepEqual(s.historico, [{ data: '2026-12-28', tipo: 'total', grupos: [{ alvo: '8', cargas: [20], feitas: [8, 8] }] }]);
  assert.deepEqual(p.historico, [], 'sem carga nem repetições não registra');
  assert.deepEqual(c.historico, [{ data: '2026-12-28', pulado: true }]);
  L.registrarFeito(c, '2026-12-28');
  assert.deepEqual(c.historico, [{ data: '2026-12-28', tipo: 'total', grupos: [{ alvo: '12', cargas: [10], feitas: [12, 12, 12] }] }], 'feito depois, no mesmo dia');
  L.registrarPulo(p, '2026-12-28');
  L.registrarFeito(p, '2026-12-28');
  assert.deepEqual(p.historico, [], 'refazer no mesmo dia tira o "pulado"');
  const ed = L.editarExercicio(e, 'A', s.id, { ...s, grupos: [{ ...s.grupos[0], cargas: [22] }] });
  assert.equal(ed.historico.length, 1, 'editar mantém o histórico');
  L.registrarPulo(ed, '2026-12-20');
  assert.deepEqual(ed.historico.map(h => h.pulado ?? h.grupos[0].cargas[0]), [true, 20]);
  assert.deepEqual(L.normalizarEstado(JSON.parse(JSON.stringify(e))), e);
});

test('andamento guardado: descarta o que não serve e aceita o da versão antiga', () => {
  const e = L.estadoInicial();
  const [s, r, t] = ['Remada', 'Rosca', 'Puxada'].map(nome => L.adicionarExercicio(e, 'B', { nome, series: '3' }));
  const base = { treino: 'B', data: '2026-12-28' };
  assert.equal(L.normalizarAndamento(null, e), null);
  assert.equal(L.normalizarAndamento({ ...base, treino: 'F' }, e), null);
  assert.equal(L.normalizarAndamento({ ...base, data: 'x' }, e), null);
  assert.deepEqual(L.normalizarAndamento({ ...base, situacao: { [s.id]: 'feito', [r.id]: 'pulado', [t.id]: '<b>', outro: 'feito' }, fim: 'x' }, e),
    { ...base, situacao: { [s.id]: 'feito', [r.id]: 'pulado' }, hoje: {}, fim: null });
  assert.deepEqual(L.normalizarAndamento({ ...base, feitos: { [s.id]: 3, [r.id]: 1 }, fim: 5 }, e),
    { ...base, situacao: { [s.id]: 'feito' }, hoje: {}, fim: 5 }, 'série parcial não conta como concluído');
});

test('histórico adulterado', () => {
  const e = L.normalizarEstado({ treinos: [{ id: 'A', exercicios: [{ nome: 'X', historico: [{ data: '<b>', carga: '1' }, { data: '2026-12-01', carga: ' ' }, null, { data: '2026-12-02', carga: '8 kg', x: 1 }] }] }], descanso: 7 });
  assert.deepEqual(e.treinos[0].exercicios[0].historico, [{ data: '2026-12-02', grupos: [{ alvo: '', cargas: [8] }] }]);
  assert.equal(e.descanso, 60);
});

test('evolução das medidas em ordem de data', () => {
  const e = L.estadoInicial();
  L.salvarAvaliacao(e, { data: '2026-12-01', peso: '80' });
  L.salvarAvaliacao(e, { data: '2026-09-01', peso: '82,4', cintura: '90' });
  assert.deepEqual(L.serieMedida(e, 'peso'), [{ data: '2026-09-01', valor: 82.4 }, { data: '2026-12-01', valor: 80 }]);
  assert.deepEqual(L.medidasComEvolucao(e).map(m => m.chave), ['peso']);
});

test('gráfico: escala, pontos e nenhum estilo embutido (a CSP bloquearia)', () => {
  const p = [{ data: '2026-09-01', valor: 82.4 }, { data: '2026-12-01', valor: 80 }];
  const svg = graficoLinha(p, { rotulo: 'Peso', unidade: 'kg' });
  assert.equal(svg.match(/data-ponto=/g).length, 2);
  assert.doesNotMatch(svg, /style=|NaN|undefined/);
  assert.doesNotMatch(graficoLinha([{ data: '2026-12-01', valor: 5 }], { rotulo: 'x' }), /NaN|Infinity/);
  assert.doesNotMatch(graficoLinha(p.map(x => ({ ...x, valor: 0 })), { rotulo: 'x' }), /NaN|Infinity/);
});
