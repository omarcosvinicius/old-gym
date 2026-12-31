// Regras do app "Old Gym" (sem nada de tela).
// Testadas em testes/teste_logica.mjs  ->  node --test testes/

import * as S from './series.js';
import { limparAvatar } from './avatar.js';
import { escolherCorpo, medirCorpo, corpoComEvolucao } from './corpo.js';

// Versão do app, mostrada na tela Conta. Mudar junto com o package.json.
export const VERSAO_APP = '3.5.0';

// Formato dos dados. Versão 2: treinos D a F, descanso e histórico de cargas. Versão 3: meta semanal e exercícios pulados.
// Versão 4: séries, repetições e cargas em campos próprios (ver series.js), bi-set e repetições feitas no histórico.
// Versão 5: dicas de treino, com as respostas da pessoa.
// Versão 6: avatar (só as escolhas). Versão 7: roupa do avatar e cores da roupa e da regata.
// Versão 8: primeiro corpo do avatar, escolhido pela pessoa.
export const VERSAO = 8;
export const TREINOS_IDS = ['A', 'B', 'C', 'D', 'E', 'F']; // os possíveis
export const TREINOS_FIXOS = ['A', 'B', 'C'];              // os que sempre existem
export const DESCANSOS = [30, 45, 60, 90, 120, 180];       // segundos
const DESCANSO_PADRAO = 60;
export const METAS = [1, 2, 3, 4, 5, 6, 7];               // treinos por semana
const META_PADRAO = 3;
const MAX_HISTORICO = 100; // registros por exercício
const TIPOS_DICA = ['abaixo', 'massa', 'subir', 'variar'];
const MAX_RESPOSTAS = 60;
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho',
  'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// ---------- Campos da avaliação física ----------
export const CAMPOS_BASICOS = [
  { chave: 'peso', rotulo: 'Peso', unidade: 'kg' },
  { chave: 'altura', rotulo: 'Altura', unidade: 'cm' },
];
export const DOBRAS = [
  { chave: 'subescapular', rotulo: 'Subescapular', unidade: 'mm' },
  { chave: 'tricipital', rotulo: 'Tricipital', unidade: 'mm' },
  { chave: 'abdominal', rotulo: 'Abdominal', unidade: 'mm' },
  { chave: 'suprailiaca', rotulo: 'Supra-ilíaca', unidade: 'mm' },
];
export const CAMPOS_PERIMETRIA = [
  { chave: 'bicepsDireito', rotulo: 'Bíceps direito', unidade: 'cm' },
  { chave: 'bicepsEsquerdo', rotulo: 'Bíceps esquerdo', unidade: 'cm' },
  { chave: 'torax', rotulo: 'Tórax', unidade: 'cm' },
  { chave: 'cintura', rotulo: 'Cintura', unidade: 'cm' },
  { chave: 'abdomen', rotulo: 'Abdômen', unidade: 'cm' },
  { chave: 'quadril', rotulo: 'Quadril', unidade: 'cm' },
  { chave: 'coxaDireita', rotulo: 'Coxa direita', unidade: 'cm' },
  { chave: 'coxaEsquerda', rotulo: 'Coxa esquerda', unidade: 'cm' },
  { chave: 'panturrilhaDireita', rotulo: 'Panturrilha direita', unidade: 'cm' },
  { chave: 'panturrilhaEsquerda', rotulo: 'Panturrilha esquerda', unidade: 'cm' },
];
const CAMPO_PERC = { chave: 'percGordura', rotulo: '% Gordura', unidade: '%' };

// Campos numéricos guardados em cada avaliação.
export const CAMPOS_NUMERICOS = [...CAMPOS_BASICOS, ...DOBRAS, CAMPO_PERC, ...CAMPOS_PERIMETRIA]
  .map(c => c.chave);

// Linhas da tela de comparação (inclui os campos calculados).
const COMP = 'Composição corporal';
const PERI = 'Perimetria';
export const LINHAS_COMPARACAO = [
  ...CAMPOS_BASICOS.map(c => ({ ...c, secao: COMP })),
  ...DOBRAS.map(c => ({ ...c, secao: COMP })),
  { chave: 'somaDobras', rotulo: 'Soma das dobras', unidade: 'mm', secao: COMP, calculado: true },
  { ...CAMPO_PERC, secao: COMP },
  { chave: 'pesoGordo', rotulo: 'Peso gordo', unidade: 'kg', secao: COMP, calculado: true },
  { chave: 'massaMagra', rotulo: 'Massa magra', unidade: 'kg', secao: COMP, calculado: true },
  ...CAMPOS_PERIMETRIA.map(c => ({ ...c, secao: PERI })),
];

// ---------- Utilidades ----------
export function gerarId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// IDs vão para dentro do HTML: um backup adulterado não pode trazer outra coisa neles.
function idSeguro(id) {
  return typeof id === 'string' && /^[\w-]{1,64}$/.test(id);
}

export function arredondar(v, casas = 1) {
  const f = 10 ** casas;
  return Math.round(v * f) / f;
}

// Aceita "12,5" ou "12.5". Vazio ou inválido -> null.
export function parseNumero(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v == null) return null;
  const t = String(v).trim().replace(/\s/g, '').replace(',', '.');
  if (t === '' || !/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

// Para exibir: 12.5 -> "12,5"
export function formatarNumero(v) {
  if (v == null) return '';
  return v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

// Para preencher um campo de formulário: 12.5 -> "12,5"; null -> ""
export function paraCampo(v) {
  return v == null ? '' : String(v).replace('.', ',');
}

const pad = n => String(n).padStart(2, '0');

// Data local (não usa UTC, para não "voltar um dia" à noite).
export function dataISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dataValida(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [a, m, d] = s.split('-').map(Number);
  const dt = new Date(a, m - 1, d);
  return dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function dataBR(s) {
  const [a, m, d] = s.split('-');
  return `${d}/${m}/${a}`;
}

export function somarDias(data, n) {
  const [a, m, d] = data.split('-').map(Number);
  return dataISO(new Date(a, m - 1, d + n));
}

// Datas só com o dia são lidas em UTC: o horário de verão não atrapalha a conta.
export const diasEntre = (de, ate) => Math.round((Date.parse(ate) - Date.parse(de)) / 86400000);

// ---------- Estado ----------
const treinoVazio = id => ({ id, foco: '', exercicios: [] });

export function estadoInicial() {
  return {
    versao: VERSAO,
    treinos: TREINOS_FIXOS.map(treinoVazio),
    registros: {},   // { "2026-12-08": "A" }
    avaliacoes: [],
    descanso: DESCANSO_PADRAO,
    meta: META_PADRAO, // treinos por semana
    dicas: { ligadas: true, respostas: [] }, // ver dicas.js
    avatar: null, // opcional, ver avatar.js
  };
}

// Valida e limpa dados vindos do aparelho ou de um backup.
export function normalizarEstado(obj) {
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.treinos)) {
    throw new Error('Arquivo de backup inválido.');
  }
  // Um app desatualizado descartaria os campos que não conhece.
  if (Number(obj.versao) > VERSAO) {
    throw new Error('Estes dados são de uma versão mais nova do app. Feche e abra o app para atualizar.');
  }
  const novo = estadoInicial();
  novo.treinos = TREINOS_IDS.filter(id => TREINOS_FIXOS.includes(id) || obj.treinos.some(x => x?.id === id)).map(treinoVazio);
  definirDescanso(novo, obj.descanso);
  definirMeta(novo, obj.meta);
  novo.dicas = limparDicas(obj.dicas);
  novo.avatar = limparAvatar(obj.avatar);
  for (const t of novo.treinos) {
    const orig = obj.treinos.find(x => x && x.id === t.id);
    if (!orig) continue;
    t.foco = String(orig.foco ?? '').trim();
    for (const ex of Array.isArray(orig.exercicios) ? orig.exercicios : []) {
      const id = idSeguro(ex?.id) ? ex.id : gerarId();
      // O segundo exercício do bi-set convertido tem um ID previsível: todos os aparelhos chegam ao mesmo resultado.
      const lista = ex && !Array.isArray(ex.grupos) ? S.converterAntigo(ex) : [ex];
      lista.forEach((x, i) => {
        try {
          t.exercicios.push({ id: i ? `${id.slice(0, 63)}b` : id, ...limparExercicio(x), historico: limparHistorico(x.historico) });
        } catch { /* exercício sem nome: ignorado */ }
      });
    }
    delete t.exercicios.at(-1)?.junto;
  }
  const registros = obj.registros && typeof obj.registros === 'object' ? obj.registros : {};
  for (const [data, t] of Object.entries(registros)) {
    if (dataValida(data) && TREINOS_IDS.includes(t)) novo.registros[data] = t;
  }
  for (const av of Array.isArray(obj.avaliacoes) ? obj.avaliacoes : []) {
    try {
      const id = idSeguro(av?.id) ? av.id : undefined;
      salvarAvaliacao(novo, { ...av, id });
    } catch { /* avaliação sem data: ignorada */ }
  }
  return novo;
}

export function temConteudo(estado) {
  return estado.avatar != null || estado.avaliacoes.length > 0 || Object.keys(estado.registros).length > 0
    || estado.treinos.length > TREINOS_FIXOS.length || estado.treinos.some(t => t.foco || t.exercicios.length > 0);
}

export function resumoDados(estado) {
  const n = (qtd, um, varios) => `${qtd} ${qtd === 1 ? um : varios}`;
  return [
    n(estado.treinos.reduce((s, t) => s + t.exercicios.length, 0), 'exercício', 'exercícios'),
    n(Object.keys(estado.registros).length, 'dia marcado', 'dias marcados'),
    n(estado.avaliacoes.length, 'avaliação', 'avaliações'),
  ].join(', ');
}

// ---------- Treinos e exercícios ----------
export function acharTreino(estado, id) {
  const t = estado.treinos.find(x => x.id === id);
  if (!t) throw new Error(`Treino ${id} não existe.`);
  return t;
}

// Cria o próximo treino livre (D, E, F). Devolve null se já existem todos.
export function adicionarTreino(estado) {
  const id = TREINOS_IDS.find(x => !estado.treinos.some(t => t.id === x));
  if (!id) return null;
  estado.treinos.push(treinoVazio(id));
  estado.treinos.sort((a, b) => a.id.localeCompare(b.id));
  return id;
}

// Os dias já marcados com ele continuam no calendário.
export function removerTreino(estado, id) {
  if (TREINOS_FIXOS.includes(id)) throw new Error(`O treino ${id} não pode ser excluído.`);
  acharTreino(estado, id);
  estado.treinos = estado.treinos.filter(t => t.id !== id);
}

export function definirDescanso(estado, segundos) {
  const s = Number(segundos);
  estado.descanso = DESCANSOS.includes(s) ? s : DESCANSO_PADRAO;
}

export function definirMeta(estado, treinosPorSemana) {
  const n = Number(treinosPorSemana);
  estado.meta = METAS.includes(n) ? n : META_PADRAO;
}

// respostas: [{ tipo, ex: ID do exercício ou '', data, util }], da mais antiga para a mais nova.
export function limparDicas(d) {
  const respostas = (Array.isArray(d?.respostas) ? d.respostas : [])
    .filter(r => TIPOS_DICA.includes(r?.tipo) && (r.ex === '' || idSeguro(r.ex)) && dataValida(r.data) && typeof r.util === 'boolean')
    .map(({ tipo, ex, data, util }) => ({ tipo, ex, data, util }))
    .sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_RESPOSTAS);
  return { ligadas: d?.ligadas !== false, respostas };
}

export function definirFoco(estado, treinoId, foco) {
  acharTreino(estado, treinoId).foco = String(foco ?? '').trim();
}

function texto(v) {
  return String(v ?? '').trim();
}

// Aceita também o cadastro antigo, em texto (series, repeticoes, carga).
function limparExercicio(d = {}) {
  const nome = texto(d?.nome);
  if (!nome) throw new Error('Informe o nome do exercício.');
  if (!Array.isArray(d.grupos)) d = { ...S.converterAntigo({ ...d, nome: 'x', historico: [] })[0], obs: d.obs, junto: d.junto };
  const tipo = Object.hasOwn(S.TIPOS_CARGA, d.tipo ?? '') ? d.tipo : 'total';
  const grupos = S.limparGrupos(d.grupos, tipo);
  const ex = {
    nome,
    tipo, // como a carga é anotada
    grupos: grupos.length ? grupos : S.limparGrupos([{ series: 1, tecnica: 'normal', reps: [], cargas: [null] }], tipo),
    obs: texto(d.obs), // na tela: "Máquina e ajustes"
  };
  if (d.junto === true) ex.junto = true; // bi-set com o próximo
  if (d.conferir === true) ex.conferir = true; // convertido com dúvida: a pessoa confere
  if (d.antigo) ex.antigo = { series: texto(d.antigo.series), repeticoes: texto(d.antigo.repeticoes), carga: texto(d.antigo.carga) };
  return ex;
}

function indiceExercicio(treino, exId) {
  const i = treino.exercicios.findIndex(e => e.id === exId);
  if (i < 0) throw new Error('Exercício não encontrado.');
  return i;
}

export function adicionarExercicio(estado, treinoId, dados) {
  const t = acharTreino(estado, treinoId);
  const ex = { id: gerarId(), ...limparExercicio(dados), historico: [] };
  t.exercicios.push(ex);
  return ex;
}

// Quem edita já conferiu: tira o aviso da conversão. O histórico e o bi-set continuam.
export function editarExercicio(estado, treinoId, exId, dados) {
  const t = acharTreino(estado, treinoId);
  const i = indiceExercicio(t, exId);
  const { junto, antigo, historico } = t.exercicios[i];
  t.exercicios[i] = { id: exId, ...limparExercicio({ ...dados, junto, antigo, conferir: false }), historico };
  return t.exercicios[i];
}

// Mover ou excluir não pode ligar exercícios que não eram do mesmo bi-set.
function mantendoPares(treino, mudar) {
  const pares = treino.exercicios.flatMap((ex, i, l) => (ex.junto && l[i + 1] ? [[ex.id, l[i + 1].id]] : []));
  mudar();
  treino.exercicios.forEach((ex, i, l) => {
    delete ex.junto;
    if (pares.some(p => p.includes(ex.id) && l[i + 1] && p.includes(l[i + 1].id))) ex.junto = true;
  });
}

// Liga ou desliga o bi-set com o exercício seguinte. Devolve false se for o último.
export function alternarJunto(estado, treinoId, exId) {
  const t = acharTreino(estado, treinoId);
  const i = indiceExercicio(t, exId);
  if (i === t.exercicios.length - 1) return false;
  if (t.exercicios[i].junto) delete t.exercicios[i].junto;
  else t.exercicios[i].junto = true;
  return true;
}

export function removerExercicio(estado, treinoId, exId) {
  const t = acharTreino(estado, treinoId);
  const i = indiceExercicio(t, exId);
  mantendoPares(t, () => t.exercicios.splice(i, 1));
}

// delta = -1 (sobe) ou +1 (desce). Devolve false se não dá para mover.
export function moverExercicio(estado, treinoId, exId, delta) {
  const t = acharTreino(estado, treinoId);
  const i = indiceExercicio(t, exId);
  const j = i + delta;
  if (j < 0 || j >= t.exercicios.length) return false;
  mantendoPares(t, () => { [t.exercicios[i], t.exercicios[j]] = [t.exercicios[j], t.exercicios[i]]; });
  return true;
}

// Exercícios em sequência: [[ex], [ex, ex], ...]. Mais de um = bi-set, tri-set...
export function emBlocos(exercicios) {
  const blocos = [];
  exercicios.forEach((ex, i) => {
    if (i && exercicios[i - 1].junto) blocos.at(-1).push(ex);
    else blocos.push([ex]);
  });
  return blocos;
}

// "1 × 15, 2 × 10"
export const descricaoSeries = ex => ex.grupos.map(S.textoGrupo).join(', ');

// ---------- Histórico de cargas ----------
// Um registro por dia, do mais antigo para o mais novo:
//   { data, tipo, grupos: [{ alvo, cargas, feitas }] }, { data, pulado: true }
//   ou { data, carga } quando o texto antigo não deu para converter.
function limparHistorico(lista) {
  const porDia = new Map();
  for (const h of Array.isArray(lista) ? lista : []) {
    if (!dataValida(h?.data)) continue;
    const novo = h.pulado === true ? { data: h.data, pulado: true }
      : S.limparRegistro(h) ?? (texto(h.carga) ? { data: h.data, carga: texto(h.carga) } : null);
    if (novo) porDia.set(h.data, novo);
  }
  return [...porDia.values()].sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_HISTORICO);
}

// valores: o que foi feito em cada grupo; sem isso, vale o planejado.
export function registrarFeito(ex, data, valores = S.planejado(ex)) {
  const semPulo = ex.historico.filter(h => !(h.pulado && h.data === data)); // refez no mesmo dia
  const grupos = S.alvos(ex.grupos).map((alvo, i) => ({ alvo, ...valores[i] }));
  ex.historico = limparHistorico([...semPulo, { data, tipo: ex.tipo, grupos }]);
}

export function registrarPulo(ex, data) {
  ex.historico = limparHistorico([...ex.historico, { data, pulado: true }]);
}

// ---------- Modo treino ----------
// Andamento: { treino, data, situacao: { idDoExercicio: 'feito' ou 'pulado' },
//   hoje: { idDoExercicio: ajuste só deste dia, ver planejado() em series.js }, fim: fim do descanso (ms) ou null }
export function iniciarAndamento(treino, data) {
  return { treino, data, situacao: {}, hoje: {}, fim: null };
}

export function normalizarAndamento(obj, estado) {
  const t = estado.treinos.find(x => x.id === obj?.treino);
  if (!t || !dataValida(obj.data)) return null;
  const a = iniciarAndamento(t.id, obj.data);
  for (const ex of t.exercicios) {
    const s = obj.situacao?.[ex.id];
    if (s === 'feito' || s === 'pulado') a.situacao[ex.id] = s;
    // Treino começado na versão antiga, que contava as séries: só vale o exercício completo.
    else if (obj.feitos?.[ex.id] >= totalSeries(ex)) a.situacao[ex.id] = 'feito';
    const hoje = S.limparHoje(obj.hoje?.[ex.id], ex);
    if (hoje) a.hoje[ex.id] = hoje;
  }
  if (Number.isFinite(obj.fim)) a.fim = obj.fim;
  return a;
}

export const totalSeries = ex => ex.grupos.reduce((n, g) => n + g.series, 0);

// O que vale hoje para o exercício: o ajuste do dia ou, sem ele, o planejado.
export const valoresDeHoje = (andamento, ex) => S.limparHoje(andamento.hoje?.[ex.id], ex) ?? S.planejado(ex);

// Muda só o dia de hoje; a ficha fica como está. mudanca: { cargas } ou { serie, feita }
export function ajustarHoje(andamento, ex, grupo, { cargas, serie, feita }) {
  const v = valoresDeHoje(andamento, ex);
  if (!v[grupo]) return;
  if (cargas) v[grupo].cargas = cargas;
  if (feita !== undefined) v[grupo].feitas[serie] = feita;
  andamento.hoje = { ...andamento.hoje, [ex.id]: v };
}

// situacao: 'feito', 'pulado' ou null (volta a ficar por fazer)
export function definirSituacao(andamento, exId, situacao) {
  if (situacao) andamento.situacao[exId] = situacao;
  else delete andamento.situacao[exId];
}

export function progresso(estado, andamento) {
  const { exercicios } = acharTreino(estado, andamento.treino);
  const contar = s => exercicios.filter(ex => andamento.situacao[ex.id] === s).length;
  const feitos = contar('feito');
  const pulados = contar('pulado');
  return { total: exercicios.length, feitos, pulados, faltam: exercicios.length - feitos - pulados };
}

// Marca o dia no calendário e guarda, em cada exercício, o que foi feito ou que ele foi pulado.
// Devolve o que saiu diferente da ficha (ver mudancasDoDia).
export function concluirAndamento(estado, andamento) {
  marcarDia(estado, andamento.data, andamento.treino);
  for (const ex of acharTreino(estado, andamento.treino).exercicios) {
    const s = andamento.situacao[ex.id];
    if (s === 'pulado') registrarPulo(ex, andamento.data);
    if (s === 'feito') registrarFeito(ex, andamento.data, valoresDeHoje(andamento, ex));
  }
  return mudancasDoDia(estado, andamento.treino, andamento.data);
}

// O que foi feito no dia com carga diferente da ficha, ou por mais tempo, para perguntar se a ficha muda:
//   [{ exId, nome, grupo, alvo, de, para, menor }]. menor: alguma carga abaixo da ficha.
// Lê do histórico: dá para perguntar de novo se o celular fechou o app antes da resposta.
export function mudancasDoDia(estado, treinoId, data) {
  const mudancas = [];
  for (const ex of estado.treinos.find(t => t.id === treinoId)?.exercicios ?? []) {
    const dia = ex.historico.find(h => h.data === data && h.grupos && h.tipo === ex.tipo);
    const nomes = S.alvos(ex.grupos);
    ex.grupos.forEach((g, i) => {
      const feito = dia?.grupos.find(x => x.alvo === nomes[i]);
      if (!feito) return;
      const { cargas, feitas = [] } = feito;
      const base = { exId: ex.id, nome: ex.nome, grupo: i, alvo: nomes[i] };
      // Carga apagada no dia não apaga a da ficha.
      if (cargas.length === g.cargas.length && cargas.some((c, k) => c !== g.cargas[k]) && !cargas.some((c, k) => c === null && g.cargas[k] !== null)) {
        mudancas.push({ ...base, de: { cargas: g.cargas }, para: { cargas }, menor: cargas.some((c, k) => c < (g.cargas[k] ?? 0)) });
      }
      if (g.tecnica === 'tempo' && feitas.length && Math.min(...feitas) > g.segundos) {
        mudancas.push({ ...base, de: { segundos: g.segundos }, para: { segundos: Math.min(...feitas) }, menor: false });
      }
    });
  }
  return mudancas;
}

// Grava na ficha as mudanças aceitas. Ignora o que não existe mais (os dados podem ter vindo da nuvem no meio).
export function atualizarFicha(estado, treinoId, mudancas) {
  const t = estado.treinos.find(x => x.id === treinoId);
  for (const { exId, grupo, alvo, para } of mudancas) {
    const ex = t?.exercicios.find(x => x.id === exId);
    if (!ex || S.alvos(ex.grupos)[grupo] !== alvo) continue;
    Object.assign(ex.grupos[grupo], structuredClone(para));
  }
}

// ---------- Calendário ----------
export function marcarDia(estado, data, treinoId) {
  if (!dataValida(data)) throw new Error('Data inválida.');
  if (treinoId == null || treinoId === '') {
    delete estado.registros[data];
    return;
  }
  if (!TREINOS_IDS.includes(treinoId)) throw new Error(`Treino ${treinoId} não existe.`);
  estado.registros[data] = treinoId;
}

// Dia mais recente em que o treino foi feito, ou null.
export function ultimoDia(estado, treinoId) {
  return Object.keys(estado.registros).filter(d => estado.registros[d] === treinoId).sort().at(-1) ?? null;
}

// mes = 1..12. Começa no domingo; null = espaço vazio antes do dia 1.
export function gradeDoMes(ano, mes) {
  const primeiroDiaSemana = new Date(ano, mes - 1, 1).getDay();
  const totalDias = new Date(ano, mes, 0).getDate();
  const grade = Array(primeiroDiaSemana).fill(null);
  for (let d = 1; d <= totalDias; d++) grade.push({ dia: d, data: `${ano}-${pad(mes)}-${pad(d)}` });
  return grade;
}

export function mudarMes(ano, mes, delta) {
  const d = new Date(ano, mes - 1 + delta, 1);
  return { ano: d.getFullYear(), mes: d.getMonth() + 1 };
}

export function resumoMes(estado, ano, mes) {
  const prefixo = `${ano}-${pad(mes)}-`;
  const r = { total: 0 };
  for (const t of estado.treinos) r[t.id] = 0;
  for (const [data, t] of Object.entries(estado.registros)) {
    if (data.startsWith(prefixo)) {
      r[t] = (r[t] ?? 0) + 1; // inclui treino já excluído
      r.total++;
    }
  }
  return r;
}

// ---------- Avaliação física ----------
// % de gordura pelo protocolo de Faulkner (4 dobras):
//   %G = soma das dobras × 0,153 + 5,783
// Se a avaliação já tiver um % digitado (o da academia), ele vale.
export function calcularComposicao(av = {}) {
  const valores = DOBRAS.map(c => av[c.chave]);
  const completas = valores.every(v => typeof v === 'number');
  const soma = completas ? valores.reduce((a, b) => a + b, 0) : null;
  const somaDobras = soma == null ? null : arredondar(soma, 1);
  const percFaulkner = soma == null ? null : arredondar(soma * 0.153 + 5.783, 1);
  const percGordura = typeof av.percGordura === 'number' ? av.percGordura : percFaulkner;
  const temPeso = typeof av.peso === 'number';
  const pesoGordoExato = temPeso && percGordura != null ? av.peso * percGordura / 100 : null;
  return {
    somaDobras,
    percFaulkner,
    percGordura,
    pesoGordo: pesoGordoExato == null ? null : arredondar(pesoGordoExato, 1),
    massaMagra: pesoGordoExato == null ? null : arredondar(av.peso - pesoGordoExato, 1),
  };
}

export function salvarAvaliacao(estado, dados) {
  const data = texto(dados.data);
  if (!dataValida(data)) throw new Error('Informe a data da avaliação.');
  const av = { id: dados.id || gerarId(), data };
  for (const chave of CAMPOS_NUMERICOS) {
    const v = parseNumero(dados[chave]);
    if (v !== null) av[chave] = v;
  }
  av.obs = texto(dados.obs);
  const i = estado.avaliacoes.findIndex(a => a.id === av.id);
  if (i >= 0) estado.avaliacoes[i] = av;
  else estado.avaliacoes.push(av);
  return av;
}

export function removerAvaliacao(estado, id) {
  estado.avaliacoes = estado.avaliacoes.filter(a => a.id !== id);
}

// Mais recente primeiro.
export function avaliacoesOrdenadas(estado) {
  return [...estado.avaliacoes].sort((a, b) => b.data.localeCompare(a.data));
}

export function avaliacaoAnterior(estado, id) {
  const lista = avaliacoesOrdenadas(estado);
  const i = lista.findIndex(a => a.id === id);
  return i >= 0 ? lista[i + 1] ?? null : null;
}

// Dados de uma avaliação para o corpo do avatar. Sem dizer qual, a última que tem peso e percentual de gordura:
// uma avaliação só com medidas não apaga o corpo (decisão do Marcos, 31/12/2026).
// A altura de um adulto não muda: vale a mais recente, mesmo que seja de outra avaliação.
function dadosDoCorpo(estado, id) {
  const lista = avaliacoesOrdenadas(estado);
  const altura = lista.find(a => typeof a.altura === 'number')?.altura;
  const dados = av => ({ ...av, altura, percGordura: calcularComposicao(av).percGordura });
  return lista.filter(a => id === undefined || a.id === id).map(dados).find(medirCorpo) ?? null;
}

// Corpo calculado só pela avaliação: a sugestão mostrada na hora da escolha. null = faltam dados.
export const corpoSugerido = estado => escolherCorpo(dadosDoCorpo(estado) ?? {});

// O que fica guardado quando a pessoa escolhe um corpo: ele e as medidas de hoje, o ponto de partida.
export function escolhaDeCorpo(estado, inicial) {
  const dados = dadosDoCorpo(estado), medida = medirCorpo(dados ?? {});
  return medida && { inicial, avaliacao: dados.id, gordura: medida.gordura, magra: medida.magra };
}

// Corpo do avatar hoje: o escolhido, mudado pela diferença até a última avaliação completa. null = ainda não escolheu.
export function corpoAtual(estado, avatar = estado.avatar) {
  const escolha = avatar?.corpo, agora = medirCorpo(dadosDoCorpo(estado) ?? {});
  if (!escolha) return null;
  if (!agora) return escolha.inicial; // as avaliações foram excluídas
  // A avaliação da escolha pode ter sido corrigida depois: valem os números dela hoje. Se foi excluída, os guardados.
  return corpoComEvolucao(escolha.inicial, medirCorpo(dadosDoCorpo(estado, escolha.avaliacao) ?? {}) ?? escolha, agora);
}

// Valores de uma medida ao longo do tempo, do mais antigo para o mais novo.
export function serieMedida(estado, chave) {
  return avaliacoesOrdenadas(estado).reverse()
    .map(av => ({ data: av.data, valor: { ...av, ...calcularComposicao(av) }[chave] ?? null }))
    .filter(p => p.valor !== null);
}

// Medidas com pelo menos dois valores: só elas têm evolução para mostrar.
export function medidasComEvolucao(estado) {
  return LINHAS_COMPARACAO.filter(l => serieMedida(estado, l.chave).length > 1);
}

export function linhasComparacao(atual, anterior) {
  const va = { ...atual, ...calcularComposicao(atual) };
  const vb = anterior ? { ...anterior, ...calcularComposicao(anterior) } : null;
  return LINHAS_COMPARACAO.map(l => {
    const a = va[l.chave] ?? null;
    const b = vb ? vb[l.chave] ?? null : null;
    return { ...l, atual: a, anterior: b, diferenca: a != null && b != null ? arredondar(a - b, 2) : null };
  });
}
