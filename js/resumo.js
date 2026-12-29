// Resumos em texto: rendimento do mês (calendário) e resultado da avaliação física.
// Tudo é calculado no aparelho. Os textos podem trazer nomes digitados: passar por esc() antes do HTML.
import * as L from './logica.js';
import { TIPOS_CARGA, evolucao } from './series.js';
import { escolherFrase } from './frases.js';

const DIAS_ESQUECIDO = 10; // treino que não aparece há tantos dias
const DIAS_PAUSA = 14;     // intervalo que conta como "parou e voltou"
const PULOS = 3;           // vezes que um exercício foi pulado em 30 dias
const MUDOU = 0.5;         // kg ou cm: abaixo disto é variação normal da medida

const qtd = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const treinos = n => qtd(n, 'treino', 'treinos');
const nomeMes = mes => L.MESES[mes - 1].toLowerCase();
const num = L.formatarNumero;

// ---------- Semanas (domingo a sábado) ----------
function inicioDaSemana(data) {
  const [a, m, d] = data.split('-').map(Number);
  return L.somarDias(data, -new Date(a, m - 1, d).getDay());
}

export function treinosDaSemana(estado, data) {
  const inicio = inicioDaSemana(data);
  let n = 0;
  for (let i = 0; i < 7; i++) if (estado.registros[L.somarDias(inicio, i)]) n++;
  return n;
}

// Semanas seguidas na meta. A atual só entra se já fechou: no meio dela, não quebra a sequência.
export function semanasSeguidas(estado, hoje) {
  let n = treinosDaSemana(estado, hoje) >= estado.meta ? 1 : 0;
  for (let d = L.somarDias(hoje, -7); treinosDaSemana(estado, d) >= estado.meta; d = L.somarDias(d, -7)) n++;
  return n;
}

// ---------- Detalhes que se revezam ----------
function treinoEsquecido(estado, datas, hoje) {
  let pior = null;
  for (const t of estado.treinos) {
    if (!t.exercicios.length) continue;
    const ultima = datas.filter(d => estado.registros[d] === t.id).at(-1);
    const dias = ultima ? L.diasEntre(ultima, hoje) : 0;
    if (dias >= DIAS_ESQUECIDO && dias > (pior?.dias ?? 0)) pior = { id: t.id, dias };
  }
  return pior && `Faz ${pior.dias} dias que você não faz o treino ${pior.id}.`;
}

// A maior subida do mês, sempre comparando o mesmo grupo de séries (8 com 8), anotado do mesmo jeito.
function cargaQueSubiu(estado, prefixo) {
  let melhor = null;
  for (const ex of estado.treinos.flatMap(t => t.exercicios)) {
    for (const { dias } of evolucao(ex)) {
      const cargas = dias.filter(d => d.cargas[0] > 0 && (!d.tipo || d.tipo === ex.tipo)).reverse();
      const noMes = cargas.filter(d => d.data.startsWith(prefixo));
      if (!noMes.length) continue;
      const antes = (cargas.filter(d => d.data < prefixo).at(-1) ?? noMes[0]).cargas[0];
      const depois = noMes.at(-1).cargas[0];
      if (depois / antes > (melhor?.ganho ?? 1)) melhor = { ganho: depois / antes, ex, antes, depois };
    }
  }
  if (!melhor) return null;
  const { ex, antes, depois } = melhor;
  return `${ex.nome}: a carga subiu de ${num(antes)} para ${num(depois)} kg${TIPOS_CARGA[ex.tipo].sufixo}.`;
}

function exercicioPulado(estado, hoje) {
  const desde = L.somarDias(hoje, -30);
  let pior = null;
  for (const ex of estado.treinos.flatMap(t => t.exercicios)) {
    const n = ex.historico.filter(h => h.pulado && h.data > desde).length;
    if (n >= PULOS && n > (pior?.n ?? 0)) pior = { n, nome: ex.nome };
  }
  return pior && `${pior.nome} foi pulado ${pior.n} vezes em 30 dias. Que tal trocar por outro?`;
}

// ---------- Calendário ----------
// Devolve { tipo, frase, detalhes, semana }; null para meses que ainda não chegaram.
export function resumoDoMes(estado, ano, mes, hoje) {
  const chave = (a, m) => `${a}-${String(m).padStart(2, '0')}-`;
  const prefixo = chave(ano, mes);
  if (prefixo > hoje) return null;
  const datas = Object.keys(estado.registros).filter(d => d <= hoje).sort();
  const total = datas.filter(d => d.startsWith(prefixo)).length;
  const ant = L.mudarMes(ano, mes, -1);
  const doAnterior = datas.filter(d => d.startsWith(chave(ant.ano, ant.mes)));
  const comparado = (n, ate = '') => {
    const dif = total - n;
    return dif ? `${Math.abs(dif)} a ${dif > 0 ? 'mais' : 'menos'} que em ${nomeMes(ant.mes)}${ate}` : `igual a ${nomeMes(ant.mes)}${ate}`;
  };

  if (!hoje.startsWith(prefixo)) {
    const porMes = {};
    for (const d of datas) porMes[d.slice(0, 8)] = (porMes[d.slice(0, 8)] ?? 0) + 1;
    const outros = Object.entries(porMes).filter(([m]) => m !== prefixo).map(([, n]) => n);
    const tipo = !total ? 'mesVazio' : outros.length && total > Math.max(...outros) ? 'melhorMes' : 'mesPassado';
    const texto = `${treinos(total)} em ${nomeMes(mes)}${doAnterior.length ? `, ${comparado(doAnterior.length)}` : ''}.`;
    return { tipo, frase: escolherFrase(tipo, `${prefixo}01`), detalhes: total ? [texto] : [], semana: null };
  }

  const dia = Number(hoje.slice(8));
  const semana = { feitos: treinosDaSemana(estado, hoje), meta: estado.meta };
  const pronto = (tipo, ...detalhes) =>
    ({ tipo, frase: escolherFrase(tipo, hoje), detalhes: detalhes.filter(Boolean), semana });
  if (!datas.length) return pronto('primeiro', 'Conclua um treino, ou toque num dia para marcar, e o resumo do mês aparece aqui.');

  const ultima = datas.at(-1);
  const parado = L.diasEntre(ultima, hoje);
  if (parado >= DIAS_PAUSA) return pronto('parado', `Faz ${parado} dias desde o último treino.`);

  const faltam = estado.meta - semana.feitos;
  // Dias que ainda dá para treinar na semana (hoje só conta se ainda não treinou).
  const restam = 7 - L.diasEntre(inicioDaSemana(hoje), hoje) - (estado.registros[hoje] ? 1 : 0);
  const daSemana = faltam <= 0 ? 'A meta desta semana já está paga.'
    : faltam <= restam ? `${faltam === 1 ? 'Falta' : 'Faltam'} ${treinos(faltam)} para fechar a semana na meta.`
      : 'A meta desta semana não fecha mais, mas cada treino conta.';

  const seguidas = semanasSeguidas(estado, hoje);
  const extras = [
    seguidas >= 2 && `São ${seguidas} semanas seguidas na meta.`,
    cargaQueSubiu(estado, prefixo),
    treinoEsquecido(estado, datas, hoje),
    exercicioPulado(estado, hoje),
  ].filter(Boolean);
  const extra = extras[dia % extras.length];

  const penultima = datas.at(-2);
  if (penultima && L.diasEntre(penultima, ultima) >= DIAS_PAUSA && parado < 7) {
    return pronto('volta', `Você voltou depois de ${L.diasEntre(penultima, ultima)} dias.`, daSemana);
  }
  // Quem começou a usar o app no meio do mês é cobrado só a partir do primeiro treino.
  const primeiroDia = datas[0] > `${prefixo}01` ? Number(datas[0].slice(8)) : 1;
  const dias = dia - primeiroDia + 1;
  if (dias < 7) {
    const feitos = total ? `${total === 1 ? 'Já foi' : 'Já foram'} ${treinos(total)}.` : '';
    const alvo = doAnterior.length > total ? `${L.MESES[ant.mes - 1]} fechou com ${doAnterior.length}: dá para passar.` : daSemana;
    return pronto(primeiroDia === 1 ? 'mesNovo' : 'comeco', feitos, alvo);
  }
  const ritmo = total / (estado.meta * dias / 7);
  if (ritmo < 0.9) return pronto('abaixo', daSemana, extra);
  const ateHoje = doAnterior.filter(d => Number(d.slice(8)) <= dia).length;
  return pronto(ritmo >= 1.2 ? 'acima' : 'emDia',
    `${treinos(total)} até hoje${ateHoje ? `, ${comparado(ateHoje, ` até o dia ${dia}`)}` : ''}.`, extra);
}

// ---------- Avaliação física ----------
const sinal = v => (Math.abs(v) < MUDOU ? 0 : Math.sign(v));
const VERBOS = { '-1': 'perdeu', 0: 'manteve', 1: 'ganhou' };

// "perdeu 2 kg de gordura e manteve a massa magra"; o verbo não se repete.
function mudancas(gordura, magra) {
  const parte = (dif, nome) => (sinal(dif) ? `${num(Math.abs(dif))} kg de ${nome}` : `a ${nome}`);
  const verbo = VERBOS[sinal(magra)];
  return `${VERBOS[sinal(gordura)]} ${parte(gordura, 'gordura')} e ${sinal(gordura) === sinal(magra) ? '' : `${verbo} `}${parte(magra, 'massa magra')}`;
}

// O % veio das dobras (Faulkner) ou foi digitado?
const metodo = c => (c.percFaulkner != null && c.percGordura === c.percFaulkner ? 'dobras' : 'digitado');

// Diz de onde veio o % de gordura da avaliação; vazio quando não há %.
export function origemPercentual(av) {
  const c = L.calcularComposicao(av);
  if (c.percGordura == null) return '';
  return metodo(c) === 'dobras' ? '% de gordura calculado pelas 4 dobras (protocolo de Faulkner).' : '% de gordura digitado, sem cálculo do app.';
}

// Devolve { tipo, frase, detalhes, conselho }.
export function resumoAvaliacao(atual, anterior) {
  const pronto = (tipo, detalhes, conselho = '') =>
    ({ tipo, frase: escolherFrase(tipo, atual.data), detalhes: detalhes.filter(Boolean), conselho });
  if (!anterior) return pronto('avPrimeira', ['Na próxima avaliação, o app conta aqui o que mudou.']);

  const desde = `Desde ${L.dataBR(anterior.data)}, você `;
  const linhas = L.linhasComparacao(atual, anterior);
  const dif = chave => linhas.find(l => l.chave === chave).diferenca;
  const medidas = linhas.filter(l => l.secao === 'Perimetria' && Math.abs(l.diferenca ?? 0) >= MUDOU)
    .sort((a, b) => Math.abs(b.diferenca) - Math.abs(a.diferenca)).slice(0, 3)
    .map(l => `${l.rotulo.toLowerCase()} ${l.diferenca > 0 ? '+' : '−'}${num(Math.abs(l.diferenca))} cm`);
  const textoMedidas = medidas.length ? `Nas medidas: ${medidas.join(', ')}.` : '';

  const gordura = dif('pesoGordo');
  const magra = dif('massaMagra');
  if (gordura === null || magra === null) {
    const peso = dif('peso');
    if (peso === null) return pronto('avSemComparar', [textoMedidas], 'Com o peso e as quatro dobras nas duas avaliações, o app mostra o que mudou em gordura e músculo.');
    const texto = Math.abs(peso) < MUDOU ? 'manteve o peso' : `${peso > 0 ? 'ganhou' : 'perdeu'} ${num(Math.abs(peso))} kg`;
    return pronto('avPeso', [`${desde}${texto}.`, textoMedidas], 'Com as quatro dobras nas duas avaliações, o app mostra quanto foi gordura e quanto foi músculo.');
  }

  const tipo = {
    '-1,1': 'avRecomposicao', '-1,0': 'avSecou', '-1,-1': 'avPerdeuTudo',
    '0,1': 'avGanhouMassa', '0,0': 'avEstavel', '0,-1': 'avMusculo',
    '1,1': 'avVolume', '1,0': 'avGordura', '1,-1': 'avMusculo',
  }[`${sinal(gordura)},${sinal(magra)}`];
  const [antes, agora] = [anterior, atual].map(L.calcularComposicao);
  const conselhos = {
    avPerdeuTudo: magra < gordura ? 'A maior parte do que saiu foi massa magra. Vale rever cargas e alimentação com um profissional.'
      : 'Saiu mais gordura do que massa magra. Manter as cargas ajuda a segurar o músculo.',
    avMusculo: 'Vale rever cargas, descanso e alimentação com um profissional.',
    avVolume: gordura > magra ? 'A gordura subiu mais do que a massa magra. Vale rever a alimentação com um profissional.' : '',
    avGordura: 'Vale rever a alimentação e a frequência dos treinos com um profissional.',
  };
  const metodos = metodo(antes) !== metodo(agora)
    ? 'Atenção: o % de gordura das duas avaliações veio de métodos diferentes, então a comparação pode enganar.' : '';
  return pronto(tipo, [
    `${desde}${mudancas(gordura, magra)}.`,
    antes.percGordura !== agora.percGordura && `O % de gordura foi de ${num(antes.percGordura)} para ${num(agora.percGordura)}.`,
    textoMedidas,
  ], [metodos, conselhos[tipo]].filter(Boolean).join(' '));
}
