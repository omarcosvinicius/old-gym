// Dicas de treino calculadas no aparelho, sem IA. Nada muda na ficha: a pessoa decide.
// Os textos podem trazer nomes digitados: passar por esc() antes do HTML. Testado em testes/teste_dicas.mjs.
import * as L from './logica.js';
import * as S from './series.js';

const SEGUIDOS_SUBIR = 3;    // treinos cumprindo o planejado com a mesma carga
const SEGUIDOS_ABAIXO = 2;   // treinos abaixo do planejado
const DIAS_IGUAL = 42;       // sem mudar nada
const TREINOS_IGUAL = 5;     // e com pelo menos estes treinos no período
const DIAS_RECENTE = 21;     // exercício parado há mais tempo não gera dica
const DIAS_AVALIACAO = 45;   // idem para a avaliação física
const MASSA = 0.5;           // kg: abaixo disto é variação normal da medida
const PAUSA_UTIL = 21;       // dias sem repetir a dica do mesmo exercício
const PAUSA_NAO = 30;        // dias sem o tipo de dica que não ajudou; dobra a cada "não" seguido
const PAUSA_MAXIMA = 180;

const num = L.formatarNumero;
const soma = f => (Array.isArray(f) ? f.reduce((a, b) => a + b, 0) : f);
const temCarga = ex => ex.grupos.some(g => g.cargas.some(c => c > 0));

// Treinos do exercício que dão para comparar com a ficha de hoje: mesmos grupos e carga anotada do mesmo jeito.
function treinosDe(ex) {
  const nomes = S.alvos(ex.grupos);
  return ex.historico.filter(h => h.grupos).map(h => {
    const grupos = nomes.map(a => h.grupos.find(g => g.alvo === a));
    return { data: h.data, grupos, serve: h.grupos.length === nomes.length && grupos.every(g => g?.feitas) && (h.tipo ?? ex.tipo) === ex.tipo };
  });
}

// Compara cada grupo com o mínimo da ficha: na faixa de 8 a 10, 8 já cumpre.
function resultado(ex, treino) {
  const minimos = S.planejado(ex).map(p => soma(p.feitas[0] ?? 0));
  const grupos = treino.grupos.map((g, i) => {
    const feitas = g.feitas.map(soma);
    const total = feitas.reduce((a, b) => a + b, 0);
    if (total < minimos[i] * feitas.length) return 'abaixo';
    return feitas.length >= ex.grupos[i].series && feitas.every(f => f >= minimos[i]) ? 'cumpriu' : 'parcial';
  });
  return grupos.includes('abaixo') ? 'abaixo' : grupos.every(g => g === 'cumpriu') ? 'cumpriu' : 'parcial';
}

const cargasDe = treino => JSON.stringify(treino.grupos.map(g => g.cargas));
// A ficha já mudou para o lado da dica (sentido 1: mais carga; -1: menos)? Então ela não serve mais.
const jaMudou = (ex, treino, sentido) => treino.grupos.some((g, i) => ex.grupos[i].cargas.some((c, k) => ((c ?? 0) - (g.cargas[k] ?? 0)) * sentido > 0));
const totalFeito = treino => treino.grupos.flatMap(g => g.feitas).reduce((n, f) => n + soma(f), 0);

function abaixo(ex, treinos) {
  const ultimos = treinos.slice(-SEGUIDOS_ABAIXO);
  if (ultimos.length < SEGUIDOS_ABAIXO || !ultimos.every(t => t.serve && resultado(ex, t) === 'abaixo') || jaMudou(ex, ultimos.at(-1), -1)) return null;
  return {
    titulo: 'Segure antes de subir',
    texto: temCarga(ex) ? 'Mantenha a carga, ou baixe um pouco, até completar as séries como estão na ficha.'
      : 'Diminua um pouco o planejado na ficha até completar todas as séries, e depois volte a subir.',
    motivo: `${ex.nome}: os últimos ${SEGUIDOS_ABAIXO} treinos ficaram abaixo do planejado.`,
  };
}

function subir(ex, treinos) {
  const ultimos = treinos.slice(-SEGUIDOS_SUBIR);
  if (!temCarga(ex) || ultimos.length < SEGUIDOS_SUBIR) return null;
  if (!ultimos.every(t => t.serve && resultado(ex, t) === 'cumpriu' && cargasDe(t) === cargasDe(ultimos[0])) || jaMudou(ex, ultimos.at(-1), 1)) return null;
  // Na faixa de repetições, primeiro chega ao topo dela e só depois sobe a carga.
  const falta = ex.grupos.find((g, i) => g.max && !ultimos.at(-1).grupos[i].feitas.every(f => f >= g.max));
  return {
    titulo: 'Pronto para evoluir',
    texto: falta ? `Tente chegar a ${falta.max} repetições com a mesma carga. Quando conseguir em todas as séries, passe para a próxima carga disponível.`
      : 'Tente a próxima carga disponível, mantendo a boa execução. Se não completar as séries, volte para a atual.',
    motivo: `${ex.nome}: você cumpriu o planejado nos últimos ${SEGUIDOS_SUBIR} treinos, com a mesma carga.`,
  };
}

function variar(ex, treinos) {
  const ultimo = treinos.at(-1);
  if (!temCarga(ex) || !ultimo?.serve || jaMudou(ex, ultimo, 1) || jaMudou(ex, ultimo, -1)) return null;
  let i = treinos.length;
  while (i && treinos[i - 1].serve && cargasDe(treinos[i - 1]) === cargasDe(ultimo)) i--;
  const iguais = treinos.slice(i);
  const dias = L.diasEntre(iguais[0].data, ultimo.data);
  if (iguais.length < TREINOS_IGUAL || dias < DIAS_IGUAL || totalFeito(ultimo) > totalFeito(iguais[0])) return null;
  return {
    titulo: 'Hora de variar',
    texto: 'Converse com o seu professor sobre mudar as repetições, a pegada ou o exercício.',
    motivo: `${ex.nome}: mesma carga e mesmas repetições há ${Math.floor(dias / 7)} semanas.`,
  };
}

function massa(estado, hoje) {
  const [antes, agora] = [...estado.avaliacoes].sort((a, b) => a.data.localeCompare(b.data)).slice(-2);
  if (!agora || agora.data > hoje || L.diasEntre(agora.data, hoje) > DIAS_AVALIACAO) return null;
  const [a, b] = [antes, agora].map(L.calcularComposicao);
  const mesmoMetodo = (a.percGordura === a.percFaulkner) === (b.percGordura === b.percFaulkner);
  if (a.massaMagra === null || b.massaMagra === null || !mesmoMetodo) return null;
  const queda = L.arredondar(a.massaMagra - b.massaMagra, 1);
  if (queda < MASSA) return null;
  let cairam = 0;
  let subiram = 0;
  for (const ex of estado.treinos.flatMap(t => t.exercicios)) {
    const pontos = S.pontosDeCarga(ex).filter(p => p.data >= antes.data && p.data <= agora.data);
    if (pontos.length < 2) continue;
    if (pontos.at(-1).valor < pontos[0].valor) cairam++;
    if (pontos.at(-1).valor > pontos[0].valor) subiram++;
  }
  if (!cairam || cairam <= subiram) return null;
  return {
    desde: agora.data,
    titulo: 'Cuide da massa magra',
    texto: 'Vale rever descanso, alimentação e treino com um profissional.',
    motivo: `Entre as duas últimas avaliações, a massa magra caiu ${num(queda)} kg e a carga caiu em ${cairam} ${cairam === 1 ? 'exercício' : 'exercícios'}.`,
  };
}

// A pessoa já respondeu: espera antes de mostrar de novo.
function emPausa(respostas, tipo, ex, hoje, desde) {
  const doTipo = respostas.filter(r => r.tipo === tipo);
  let nao = 0;
  while (nao < doTipo.length && !doTipo.at(-1 - nao).util) nao++;
  if (nao && L.diasEntre(doTipo.at(-1).data, hoje) < Math.min(PAUSA_NAO * 2 ** (nao - 1), PAUSA_MAXIMA)) return true;
  const mesma = doTipo.findLast(r => r.ex === ex);
  return !!mesma && (desde ? mesma.data >= desde : L.diasEntre(mesma.data, hoje) < PAUSA_UTIL);
}

// A dica do momento: { tipo, ex, treino, titulo, texto, motivo }, ou null. Uma por vez, e no máximo uma respondida por dia.
export function dicaDoDia(estado, hoje) {
  const { ligadas, respostas } = estado.dicas;
  if (!ligadas || respostas.some(r => r.data === hoje)) return null;
  const exercicios = estado.treinos.flatMap(t => t.exercicios.filter(ex => !ex.conferir).map(ex => ({ ex, treino: t.id, treinos: treinosDe(ex) })))
    .filter(({ treinos }) => treinos.length && Math.abs(L.diasEntre(treinos.at(-1).data, hoje)) <= DIAS_RECENTE);
  const procurar = (tipo, regra) => () => {
    for (const { ex, treino, treinos } of exercicios) {
      const d = !emPausa(respostas, tipo, ex.id, hoje) && regra(ex, treinos);
      if (d) return { tipo, ex: ex.id, treino, ...d };
    }
    return null;
  };
  const daMassa = () => {
    const d = massa(estado, hoje);
    if (!d || emPausa(respostas, 'massa', '', hoje, d.desde)) return null;
    return { tipo: 'massa', ex: '', treino: null, titulo: d.titulo, texto: d.texto, motivo: d.motivo };
  };
  return procurar('abaixo', abaixo)() ?? daMassa() ?? procurar('subir', subir)() ?? procurar('variar', variar)();
}

export function responderDica(estado, { tipo, ex }, util, hoje) {
  estado.dicas = L.limparDicas({ ...estado.dicas, respostas: [...estado.dicas.respostas, { tipo, ex, data: hoje, util }] });
}
