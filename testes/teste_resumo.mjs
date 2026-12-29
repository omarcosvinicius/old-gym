// Resumos do mês e da avaliação. dez/2026: dia 1 é terça; semanas de domingo a sábado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';
import * as R from '../js/resumo.js';
import { FRASES } from '../js/frases.js';

const comDias = (dias, mes = '2026-12') => {
  const e = L.estadoInicial();
  for (const [d, t] of Object.entries(dias)) L.marcarDia(e, d.length > 2 ? d : `${mes}-${d.padStart(2, '0')}`, t);
  return e;
};
const mes = (e, hoje, m = 12, ano = 2026) => {
  const r = R.resumoDoMes(e, ano, m, hoje);
  assert.ok(FRASES[r.tipo].includes(r.frase));
  assert.doesNotMatch(JSON.stringify(r), /undefined|NaN|null.*detalhes/);
  return { ...r, texto: r.detalhes.join(' ') };
};

test('toda situação tem frase, e a mesma data mostra sempre a mesma', () => {
  for (const [tipo, lista] of Object.entries(FRASES)) assert.ok(lista.length && lista.every(f => typeof f === 'string' && f.trim()), tipo);
  const e = comDias({ 1: 'A' });
  assert.equal(mes(e, '2026-12-02').frase, mes(e, '2026-12-02').frase);
});

test('mês: sem treino nenhum, mês futuro e mês vazio', () => {
  const e = L.estadoInicial();
  assert.equal(mes(e, '2026-12-28').tipo, 'primeiro');
  assert.equal(R.resumoDoMes(e, 2027, 1, '2026-12-28'), null);
  assert.equal(mes(comDias({ 5: 'A' }), '2026-12-28', 10).tipo, 'mesVazio');
});

test('mês bom: ritmo, comparação com o mês passado até o mesmo dia e semanas seguidas', () => {
  const e = comDias({ 1: 'A', 2: 'B', 4: 'C', 7: 'A', 8: 'B', 10: 'C', 14: 'A', 15: 'B', 17: 'C', 21: 'A', 22: 'B', 26: 'C', '2026-11-03': 'A', '2026-11-30': 'B' });
  const r = mes(e, '2026-12-28');
  assert.equal(r.tipo, 'emDia');
  assert.match(r.texto, /^12 treinos até hoje, 11 a mais que em novembro até o dia 28\. São 4 semanas seguidas na meta\.$/);
  assert.deepEqual(r.semana, { feitos: 0, meta: 3 });
});

test('mês fraco: diz quanto falta na semana, sem cobrar o impossível', () => {
  const e = comDias({ 1: 'A', 4: 'C', 8: 'B', 14: 'A' });
  const r = mes(e, '2026-12-17'); // quinta
  assert.equal(r.tipo, 'abaixo');
  assert.match(r.texto, /Faltam 2 treinos para fechar a semana na meta\./);
  assert.match(mes(e, '2026-12-19').texto, /não fecha mais/); // sábado: só resta 1 dia
});

test('começo de mês, volta depois de pausa e parado', () => {
  const nov = Object.fromEntries([3, 5, 7, 10, 12, 14, 17, 19, 21, 24, 26, 28, 30].map(d => [`2026-11-${String(d).padStart(2, '0')}`, 'A']));
  const inicio = mes(comDias({ ...nov, 1: 'B' }), '2026-12-02');
  assert.equal(inicio.tipo, 'mesNovo');
  assert.equal(inicio.texto, 'Já foi 1 treino. Novembro fechou com 13: dá para passar.');
  assert.match(mes(comDias(nov), '2026-12-16').texto, /Faz 16 dias desde o último treino/);
  const volta = mes(comDias({ ...nov, 20: 'B' }), '2026-12-21');
  assert.equal(volta.tipo, 'volta');
  assert.match(volta.texto, /Você voltou depois de 20 dias\. Faltam 2 treinos/);
});

test('quem começou no meio do mês não é cobrado pelos dias anteriores', () => {
  assert.equal(mes(comDias({ 20: 'A', 22: 'B', 24: 'C', 27: 'A' }), '2026-12-28').tipo, 'emDia');
  const r = mes(comDias({ 28: 'A' }), '2026-12-28');
  assert.equal(r.tipo, 'comeco', 'dia 28 não é "mês novo"');
  assert.equal(r.texto, 'Já foi 1 treino. Faltam 2 treinos para fechar a semana na meta.');
});

test('meses anteriores viram balanço, com o melhor mês', () => {
  const e = comDias({ '2026-10-05': 'A', '2026-11-05': 'A', '2026-11-07': 'B', 5: 'A' });
  const nov = mes(e, '2026-12-28', 11);
  assert.equal(nov.tipo, 'melhorMes');
  assert.equal(nov.texto, '2 treinos em novembro, 1 a mais que em outubro.');
  assert.equal(nov.semana, null);
  assert.equal(mes(e, '2026-12-28', 10).tipo, 'mesPassado');
});

test('virada de ano: janeiro compara com dezembro, e a semana atravessa', () => {
  const e = comDias({ 28: 'A', 30: 'B', '2027-01-01': 'C' });
  assert.equal(R.treinosDaSemana(e, '2027-01-02'), 3);
  assert.equal(R.semanasSeguidas(e, '2027-01-04'), 1, 'a semana atual, ainda aberta, não quebra a sequência');
  assert.match(mes(e, '2027-01-02', 1, 2027).texto, /meta desta semana já está paga|Dezembro fechou com 2/);
});

test('detalhes que se revezam: carga que subiu, treino esquecido e exercício pulado', () => {
  const e = comDias({ 1: 'C', 7: 'A', 9: 'B', 11: 'A', 14: 'A', 16: 'B', 18: 'A', 21: 'A', 23: 'B', 25: 'A' });
  const s = L.adicionarExercicio(e, 'A', { nome: 'Supino' });
  s.historico = [{ data: '2026-11-20', grupos: [{ alvo: '8', cargas: [20] }] }, { data: '2026-12-07', pulado: true }, { data: '2026-12-25', grupos: [{ alvo: '8', cargas: [24] }, { alvo: '5', cargas: [40] }] }];
  L.adicionarExercicio(e, 'C', { nome: 'Leg press' });
  const b = L.adicionarExercicio(e, 'B', { nome: 'Rosca' });
  b.historico = ['09', '16', '23'].map(d => ({ data: `2026-12-${d}`, pulado: true }));
  const textos = [22, 23, 24, 25, 26, 27, 28].map(d => mes(e, `2026-12-${d}`).texto).join(' ');
  assert.match(textos, /Supino: a carga subiu de 20 para 24 kg\./);
  assert.match(textos, /Faz \d+ dias que você não faz o treino C\./);
  assert.match(textos, /Rosca foi pulado 3 vezes em 30 dias/);
  assert.match(textos, /semanas seguidas na meta/);
});

// ---------- Avaliação ----------
// Peso e % digitados, para escolher a gordura e a massa magra de cada caso.
const av = (data, gordo, magro, extra = {}) => ({ id: data, data, peso: gordo + magro, percGordura: gordo / (gordo + magro) * 100, ...extra });

test('avaliação: cada combinação de gordura e massa magra tem o seu resultado', () => {
  const casos = {
    avRecomposicao: [-2, 2], avSecou: [-2, 0], avPerdeuTudo: [-2, -2], avGanhouMassa: [0, 2], avEstavel: [0.2, -0.3],
    avVolume: [2, 2], avGordura: [2, 0],
  };
  for (const [tipo, [g, m]] of Object.entries(casos)) {
    const r = R.resumoAvaliacao(av('2026-12-01', 14 + g, 66 + m), av('2026-09-01', 14, 66));
    assert.equal(r.tipo, tipo);
    assert.ok(FRASES[tipo].includes(r.frase));
    assert.doesNotMatch(JSON.stringify(r), /undefined|NaN/);
  }
  for (const g of [0, 2]) assert.equal(R.resumoAvaliacao(av('2026-12-01', 14 + g, 64), av('2026-09-01', 14, 66)).tipo, 'avMusculo');
});

test('avaliação: textos com os números, medidas e conselho', () => {
  const dobras = { subescapular: 12, tricipital: 10, suprailiaca: 14 };
  const antes = { id: 'a', data: '2026-09-01', peso: 82.4, abdominal: 18, cintura: 90, torax: 101, ...dobras };
  const agora = { id: 'b', data: '2026-12-01', peso: 80, abdominal: 15, cintura: 87.5, torax: 101.2, ...dobras };
  const r = R.resumoAvaliacao(agora, antes);
  assert.equal(r.tipo, 'avPerdeuTudo');
  assert.equal(r.detalhes[0], 'Desde 01/09/2026, você perdeu 0,6 kg de gordura e 1,8 kg de massa magra.');
  assert.equal(r.detalhes[1], 'O % de gordura foi de 14 para 13,6.');
  assert.equal(r.detalhes[2], 'Nas medidas: cintura −2,5 cm.');
  assert.match(r.conselho, /maior parte do que saiu foi massa magra/);
  assert.match(R.resumoAvaliacao({ ...agora, percGordura: 20 }, antes).conselho, /métodos diferentes/);
  assert.match(R.resumoAvaliacao(av('2026-12-01', 12, 66), av('2026-09-01', 14, 66)).detalhes[0], /perdeu 2 kg de gordura e manteve a massa magra/);
  assert.match(R.resumoAvaliacao(av('2026-12-01', 14, 68), av('2026-09-01', 14, 66)).detalhes[0], /manteve a gordura e ganhou 2 kg de massa magra/);
});

test('avaliação: diz se o % de gordura foi calculado ou digitado', () => {
  const dobras = { subescapular: 10, tricipital: 12, abdominal: 15, suprailiaca: 14 };
  assert.match(R.origemPercentual(dobras), /calculado.*Faulkner/);
  assert.match(R.origemPercentual({ ...dobras, percGordura: 13.6 }), /calculado/);
  assert.match(R.origemPercentual({ ...dobras, percGordura: 20 }), /digitado/);
  assert.match(R.origemPercentual({ percGordura: 20 }), /digitado/);
  assert.equal(R.origemPercentual({ peso: 80, subescapular: 10 }), '');
});

test('avaliação: primeira, só peso e só medidas', () => {
  const a = { id: 'a', data: '2026-09-01', peso: 82.4, cintura: 90 };
  assert.equal(R.resumoAvaliacao(a, null).tipo, 'avPrimeira');
  const peso = R.resumoAvaliacao({ id: 'b', data: '2026-12-01', peso: 80 }, a);
  assert.equal(peso.tipo, 'avPeso');
  assert.deepEqual(peso.detalhes, ['Desde 01/09/2026, você perdeu 2,4 kg.']);
  const medidas = R.resumoAvaliacao({ id: 'b', data: '2026-12-01', cintura: 88 }, a);
  assert.equal(medidas.tipo, 'avSemComparar');
  assert.deepEqual(medidas.detalhes, ['Nas medidas: cintura −2 cm.']);
});
