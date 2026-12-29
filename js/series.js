// Séries, repetições e cargas: leitura do que foi digitado, conversão do cadastro antigo e comparação.
// Sem nada de tela. Testado em testes/teste_series.mjs.
import { formatarNumero, parseNumero } from './logica.js';

// Grupo de séries: { series, tecnica, reps, max, cargas, segundos }
//   normal     3 × 8 a 10      reps [8], max 10
//   drop       10+10, 20+15 kg reps [10, 10], cargas [20, 15]
//   cluster    4+4+4+4         reps [4, 4, 4, 4], segundos = pausa entre os blocos
//   isometria  segura e repete reps [10], segundos = quanto segura
//   tempo      prancha         reps [], segundos = duração
export const TIPOS_CARGA = {
  total: { nome: 'Total', frase: '', sufixo: '' },
  lado: { nome: 'Cada lado', frase: 'Peso de cada lado', sufixo: ' de cada lado' },
  halter: { nome: 'Cada halter', frase: 'Peso de cada halter', sufixo: ' em cada halter' },
  sem: { nome: 'Sem carga', frase: '', sufixo: '' },
};
export const TECNICAS = {
  normal: { nome: 'Normal', exemplo: 'séries comuns' },
  drop: { nome: 'Drop-set', exemplo: 'baixa a carga sem descansar' },
  cluster: { nome: 'Cluster', exemplo: 'pausas curtas na mesma série' },
  isometria: { nome: 'Isometria', exemplo: 'segura e depois repete' },
  tempo: { nome: 'Por tempo', exemplo: 'ex.: prancha, 1min15s' },
};
const MAX_SERIES = 20;
const MAX_GRUPOS = 12;
const PAUSA_PADRAO = 10; // segundos

const texto = v => String(v ?? '').trim();
const inteiro = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
const soma = v => (Array.isArray(v) ? v.reduce((a, b) => a + b, 0) : v);
const cargaValida = v => (typeof v === 'number' && v >= 0 && v <= 2000 ? v : null);

// ---------- Tempo ----------
// "1min15s", "1min15", "40 segundos", "20 minutos", "1:30" -> segundos; outro texto -> null
export function lerSegundos(t) {
  t = texto(t).toLowerCase();
  const m = t.match(/^(\d{1,3})\s*min(?:utos?)?\.?(?:\s*(?:e\s*)?(\d{1,2})\s*(?:s|seg|segundos?)?)?$/) ?? t.match(/^(\d{1,3}):([0-5]\d)$/);
  if (m) return Number(m[1]) * 60 + Number(m[2] ?? 0);
  const s = t.match(/^(\d{1,4})\s*(?:s|seg|segundos?|")$/);
  return s ? Number(s[1]) : null;
}

export function formatarTempo(s) {
  const min = Math.floor(s / 60);
  if (!min) return `${s}s`;
  return `${min}min${s % 60 ? `${s % 60}s` : ''}`;
}

// ---------- Conferência ----------
// Dados do aparelho ou de backup: devolve o grupo limpo, ou null se não servir.
export function limparGrupo(g) {
  const tecnica = Object.hasOwn(TECNICAS, g?.tecnica) ? g.tecnica : null;
  const series = inteiro(g?.series, 1, MAX_SERIES);
  if (!tecnica || !series || !Array.isArray(g.reps) || !Array.isArray(g.cargas)) return null;
  const emPartes = tecnica === 'drop' || tecnica === 'cluster';
  const reps = g.reps.slice(0, 10);
  if (reps.some(r => inteiro(r, 1, 999) === null)) return null;
  if (emPartes ? reps.length < 2 : reps.length > (tecnica === 'tempo' ? 0 : 1)) return null;
  const segundos = ['normal', 'drop'].includes(tecnica) ? null : inteiro(g.segundos, 1, 36000);
  if (segundos === null && !['normal', 'drop'].includes(tecnica)) return null;
  const max = !emPartes && reps.length ? inteiro(g.max, reps[0] + 1, 999) : null;
  const cargas = Array.from({ length: tecnica === 'drop' ? reps.length : 1 }, (_, i) => cargaValida(g.cargas[i]));
  return { series, tecnica, reps, max, cargas, segundos };
}

export function limparGrupos(lista, tipo) {
  const grupos = (Array.isArray(lista) ? lista : []).slice(0, MAX_GRUPOS).map(limparGrupo).filter(Boolean);
  if (tipo === 'sem') for (const g of grupos) g.cargas = g.cargas.map(() => null);
  return grupos;
}

// ---------- Formulário ----------
// Uma linha do cadastro, com tudo em texto. Lança erro com a explicação para a pessoa.
export function lerLinha({ series, reps, carga, tecnica = 'normal', extra }) {
  const g = { series: Number(texto(series)), tecnica, reps: [], max: null, cargas: [null], segundos: null };
  if (!/^\d+$/.test(texto(series)) || inteiro(g.series, 1, MAX_SERIES) === null) throw new Error(`Informe quantas séries, de 1 a ${MAX_SERIES}.`);
  const r = texto(reps);
  if (tecnica === 'tempo') {
    g.segundos = lerSegundos(r) ?? (/^\d+$/.test(r) ? Number(r) : null);
    if (!g.segundos) throw new Error('Informe o tempo. Ex.: 40s ou 1min15s.');
  } else if (tecnica === 'drop' || tecnica === 'cluster') {
    g.reps = r.split('+').map(x => (/^\s*\d+\s*$/.test(x) ? Number(x) : 0));
    if (g.reps.length < 2 || g.reps.includes(0)) {
      throw new Error(tecnica === 'drop' ? 'No drop-set, separe as repetições com +. Ex.: 10+10.' : 'No cluster, separe os blocos com +. Ex.: 4+4+4+4.');
    }
  } else if (r) {
    const m = r.match(/^(\d+)(?:\s*(?:-|a|à|até)\s*(\d+))?$/i);
    if (!m) throw new Error('Repetições inválidas. Use 12 ou 8-10.');
    g.reps = [Number(m[1])];
    if (m[2]) g.max = Number(m[2]);
    if (g.max !== null && g.max <= g.reps[0]) throw new Error('Na faixa de repetições, o segundo número é o maior. Ex.: 8-10.');
  }
  if (tecnica === 'cluster' || tecnica === 'isometria') {
    g.segundos = /^\d+$/.test(texto(extra)) ? Number(extra) : null;
    if (!g.segundos) throw new Error(tecnica === 'cluster' ? 'Informe a pausa do cluster, em segundos.' : 'Informe quantos segundos segura na isometria.');
  }
  if (texto(carga)) {
    g.cargas = (tecnica === 'drop' ? texto(carga).split('+') : [carga]).map(c => cargaValida(parseNumero(texto(c).replace(/kg$/i, ''))));
    if (g.cargas.includes(null)) throw new Error('Carga inválida. Use só o número. Ex.: 22,5.');
    if (tecnica === 'drop' && g.cargas.length !== g.reps.length) throw new Error('No drop-set, informe uma carga para cada parte. Ex.: 20+15.');
  }
  const limpo = limparGrupo(g);
  if (!limpo) throw new Error('Confira as repetições: o número é grande demais.');
  return limpo;
}

export function paraLinha(g) {
  return {
    series: String(g.series), tecnica: g.tecnica,
    reps: g.tecnica === 'tempo' ? formatarTempo(g.segundos) : g.max ? `${g.reps[0]}-${g.max}` : g.reps.join('+'),
    carga: g.cargas.every(c => c === null) ? '' : g.cargas.map(c => String(c ?? 0).replace('.', ',')).join('+'),
    extra: ['cluster', 'isometria'].includes(g.tecnica) ? String(g.segundos) : '',
  };
}

// ---------- Textos ----------
export function textoReps(g) {
  if (g.tecnica === 'tempo') return formatarTempo(g.segundos);
  const r = g.max ? `${g.reps[0]} a ${g.max}` : g.reps.join('+');
  return g.tecnica === 'isometria' && r ? `${g.segundos}s + ${r}` : r;
}

export function textoGrupo(g) {
  const r = textoReps(g);
  return r ? `${g.series} × ${r}` : `${g.series} ${g.series === 1 ? 'série' : 'séries'}`;
}

export function textoTecnica(g) {
  if (g.tecnica === 'drop') return 'drop-set';
  if (g.tecnica === 'cluster') return `cluster, ${g.segundos}s`;
  return g.tecnica === 'isometria' ? 'isometria' : '';
}

export const textoCarga = cargas => (cargas.every(c => c === null) ? '' : `${cargas.map(c => formatarNumero(c ?? 0)).join(' + ')} kg`);

// ---------- Cadastro antigo ----------
// Antes da versão 4 dos dados, séries, repetições e carga eram texto livre.
function lerRepsAntigas(series, repeticoes, obs) {
  const t = texto(repeticoes).toLowerCase();
  const n = /^\d+$/.test(texto(series)) ? inteiro(Number(series), 1, MAX_SERIES) : null;
  const total = n ?? inteiro(parseInt(series, 10), 1, MAX_SERIES) ?? 1;
  const duvida = n === null && texto(series) !== '';
  const um = dados => ({ grupos: [{ series: total, tecnica: 'normal', reps: [], max: null, segundos: null, ...dados }], duvida });
  if (!t) return um({});
  const segundos = lerSegundos(t);
  if (segundos) return um({ tecnica: 'tempo', segundos });
  const iso = t.match(/^(\d+)\s*(?:"|s|seg)\s*\+\s*(\d+)$/);
  if (iso) return um({ tecnica: 'isometria', segundos: Number(iso[1]), reps: [Number(iso[2])] });
  if (/^\d+$/.test(t)) return um({ reps: [Number(t)] });
  const faixa = t.match(/^(\d+)\s*(?:-|a|à|até)\s*(\d+)$/);
  if (faixa && Number(faixa[2]) > Number(faixa[1])) return um({ reps: [Number(faixa[1])], max: Number(faixa[2]) });
  if (/^\d+(\s*\+\s*\d+)+$/.test(t)) return um({ tecnica: 'drop', reps: t.split('+').map(Number) });

  // "2-14/1-9/3-6" = 2 séries de 14, 1 de 9 e 3 de 6
  const blocos = t.split('/').map(p => p.trim());
  const cluster = texto(obs).toLowerCase().match(/(\d+)\s*s[ée]ries de (\d+)\s*rep\D*(\d+)\s*s/);
  const grupos = blocos.map(p => {
    const m = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) return { series: Number(m[1]), tecnica: 'normal', reps: [Number(m[2])], max: null, segundos: null };
    const c = p.match(/^(\d+)\s*-?\s*cluster$/);
    if (c && cluster && Number(cluster[1]) <= 10) {
      return { series: Number(c[1]), tecnica: 'cluster', reps: Array(Number(cluster[1])).fill(Number(cluster[2])), max: null, segundos: Number(cluster[3]) || PAUSA_PADRAO };
    }
    return null;
  });
  if (blocos.length > 1 && grupos.every(Boolean)) return { grupos, duvida: duvida || grupos.reduce((s, g) => s + g.series, 0) !== n };
  // "12/10/8" com 3 séries = uma de cada
  if (blocos.length > 1 && blocos.length === n && blocos.every(p => /^\d+$/.test(p))) {
    return { grupos: blocos.map(p => ({ series: 1, tecnica: 'normal', reps: [Number(p)], max: null, segundos: null })), duvida };
  }
  return { ...um({}), duvida: true };
}

// Devolve { cargas: uma lista por grupo, tipo, duvida }, ou null se não der para entender.
function lerCargasAntigas(carga, grupos) {
  let t = texto(carga).toLowerCase();
  const todas = lista => grupos.map(() => [...lista]);
  if (!t) return { cargas: grupos.map(g => (g.tecnica === 'drop' ? g.reps.map(() => null) : [null])), tipo: null, duvida: false };
  if (/^(sem carga|peso do corpo|livre)$/.test(t)) return { cargas: todas([null]), tipo: 'sem', duvida: false };
  let tipo = null;
  t = t.replace(/\s*(?:de|em)?\s*(?:cada|por) lado$/, () => { tipo = 'lado'; return ''; })
    .replace(/\s*(?:de|em)?\s*(?:cada|por) (?:halter|m[ãa]o|bra[çc]o)$/, () => { tipo = 'halter'; return ''; });
  const partes = t.split('/').map(p => p.replace(/\s*kg\b/g, '').trim());
  const drop = grupos.length === 1 && grupos[0].tecnica === 'drop';
  if (drop) {
    const n = (partes.length > 1 ? partes : partes[0].split('+')).map(parseNumero);
    return n.length === grupos[0].reps.length && !n.includes(null) ? { cargas: [n], tipo, duvida: false } : null;
  }
  // "60-60" = o mesmo peso dos dois lados
  let pares = 0;
  const n = partes.map(p => {
    const par = p.match(/^([\d.,]+)\s*-\s*([\d.,]+)$/);
    if (par && parseNumero(par[1]) === parseNumero(par[2])) { pares++; return parseNumero(par[1]); }
    return parseNumero(p);
  });
  if (n.includes(null)) return null;
  // Lado ou halter? O texto não diz: fica "cada lado" e a pessoa confere.
  if (pares === n.length && (n.length === 1 || n.length === grupos.length)) {
    return { cargas: grupos.map((_, i) => [n[n.length === 1 ? 0 : i]]), tipo: tipo ?? 'lado', duvida: !tipo };
  }
  if (pares) return null;
  if (n.length === 2 && n[0] === n[1]) return { cargas: todas([n[0]]), tipo: tipo ?? 'lado', duvida: !tipo };
  if (n.length === 1) return { cargas: todas([n[0]]), tipo, duvida: false };
  return n.length === grupos.length ? { cargas: n.map(x => [x]), tipo, duvida: false } : null;
}

// Um exercício antigo vira um no formato novo, ou dois quando era um bi-set ("Supino + Crucifixo").
// Nunca adivinha: o que não ficou claro vem com conferir = true e o texto original em "antigo".
export function converterAntigo(ex) {
  const antigo = { series: texto(ex.series), repeticoes: texto(ex.repeticoes), carga: texto(ex.carga) };
  const historico = Array.isArray(ex.historico) ? ex.historico : [];
  const nomes = texto(ex.nome).split(/\s+\+\s+/);
  const cargas = antigo.carga.split('/');
  if (nomes.length === 2 && cargas.length === 2 && nomes.every(Boolean)) {
    return nomes.map((nome, i) => ({
      ...converterUm(nome, { ...antigo, carga: cargas[i] }, ex.obs, historico.map(h => (h?.carga ? { ...h, carga: texto(h.carga).split('/')[i] } : h))),
      ...(i === 0 && { junto: true }), conferir: true, antigo,
    }));
  }
  return [converterUm(ex.nome, antigo, ex.obs, historico)];
}

function converterUm(nome, antigo, obs, historico) {
  const reps = lerRepsAntigas(antigo.series, antigo.repeticoes, obs);
  const lida = lerCargasAntigas(antigo.carga, reps.grupos);
  const vazia = lerCargasAntigas('', reps.grupos);
  const grupos = reps.grupos.map((g, i) => limparGrupo({ ...g, cargas: (lida ?? vazia).cargas[i] }));
  const certo = grupos.every(Boolean);
  const novo = {
    nome, obs, antigo,
    tipo: lida?.tipo ?? (reps.grupos.every(g => g.tecnica === 'tempo') && !antigo.carga ? 'sem' : 'total'),
    grupos: certo ? grupos : [{ series: 1, tecnica: 'normal', reps: [], max: null, cargas: [null], segundos: null }],
  };
  if (!certo || reps.duvida || !lida || lida.duvida) novo.conferir = true;
  // As repetições daquele dia não foram anotadas: guarda só a carga, sem inventar o resto.
  novo.historico = historico.map(h => {
    const l = certo && h?.carga && !h.pulado ? lerCargasAntigas(h.carga, reps.grupos) : null;
    return l && texto(h.carga) ? { data: h.data, grupos: alvos(novo.grupos).map((alvo, i) => ({ alvo, cargas: l.cargas[i] })) } : h;
  });
  return novo;
}

// ---------- Histórico ----------
// O alvo identifica o grupo no histórico: séries de 8 se comparam com séries de 8, mesmo que a quantidade mude.
function alvoDe(g) {
  const r = g.max ? `${g.reps[0]}-${g.max}` : g.reps.join('+');
  return { normal: r, drop: `d${r}`, cluster: `c${r}`, isometria: `i${g.segundos}+${r}`, tempo: 't' }[g.tecnica];
}

export function alvos(grupos) {
  const vistos = {};
  return grupos.map(g => {
    const a = alvoDe(g);
    vistos[a] = (vistos[a] ?? 0) + 1;
    return vistos[a] > 1 ? `${a}#${vistos[a]}` : a; // dois grupos iguais no mesmo exercício
  });
}

export function nomeDoAlvo(alvo) {
  const [a, repetido] = alvo.split('#');
  const r = a.replace(/^[dct]/, '').replace('-', ' a ');
  const nome = a === '' ? 'séries' : a === 't' ? 'séries por tempo'
    : a[0] === 'd' ? `drop-set de ${r}` : a[0] === 'c' ? `cluster de ${r}`
      : a[0] === 'i' ? `isometria de ${a.slice(1).replace('+', 's + ').replace('-', ' a ')}` : `séries de ${r}`;
  return repetido ? `${nome} (${repetido}º grupo)` : nome;
}

// O que a pessoa faria seguindo a ficha: já vem preenchido no treino.
export function planejado(ex) {
  return ex.grupos.map(g => {
    const valor = g.tecnica === 'tempo' ? g.segundos : ['drop', 'cluster'].includes(g.tecnica) ? g.reps : g.reps[0] ?? null;
    return { cargas: [...g.cargas], feitas: valor === null ? [] : Array.from({ length: g.series }, () => (Array.isArray(valor) ? [...valor] : valor)) };
  });
}

const feitaValida = f => (Array.isArray(f) ? f.length > 0 && f.length <= 10 && f.every(x => inteiro(x, 0, 36000) !== null) : inteiro(f, 0, 36000) !== null);

// Ajuste do dia: só vale se ainda combina com a ficha (ela pode ter mudado no meio do treino).
export function limparHoje(lista, ex) {
  const base = planejado(ex);
  if (!Array.isArray(lista) || lista.length !== base.length) return null;
  const limpa = base.map((b, i) => {
    const h = lista[i];
    if (!Array.isArray(h?.cargas) || h.cargas.length !== b.cargas.length || !Array.isArray(h.feitas) || h.feitas.length !== b.feitas.length) return null;
    const mesmaForma = h.feitas.every((f, s) => feitaValida(f) && Array.isArray(f) === Array.isArray(b.feitas[s]) && (!Array.isArray(f) || f.length === b.feitas[s].length));
    return mesmaForma ? { cargas: h.cargas.map(cargaValida), feitas: h.feitas } : null;
  });
  return limpa.every(Boolean) ? limpa : null;
}

export function limparRegistro(h) {
  if (!Array.isArray(h?.grupos)) return null;
  const grupos = h.grupos.slice(0, MAX_GRUPOS).filter(g => typeof g?.alvo === 'string' && /^[dcit]?[\d+-]{0,60}(#\d{1,2})?$/.test(g.alvo) && Array.isArray(g.cargas) && g.cargas.length)
    .map(g => {
      const novo = { alvo: g.alvo, cargas: g.cargas.slice(0, 10).map(cargaValida) };
      if (Array.isArray(g.feitas) && g.feitas.length && g.feitas.length <= MAX_SERIES && g.feitas.every(feitaValida)) novo.feitas = g.feitas;
      return novo;
    }).filter(g => g.feitas || g.cargas.some(c => c !== null));
  if (!grupos.length) return null;
  return { data: h.data, ...(Object.hasOwn(TIPOS_CARGA, h.tipo ?? '') && { tipo: h.tipo }), grupos };
}

export const textoFeitas = (alvo, feitas) => (feitas ?? []).map(f => (alvo[0] === 't' ? formatarTempo(f) : Array.isArray(f) ? f.join('+') : f)).join(', ');

// ---------- Evolução ----------
// Compara o mesmo grupo de séries em dois dias. resultado: 'subiu', 'mais', 'igual', 'misto', 'abaixo' ou 'neutro'.
export function comparar(antes, agora) {
  if (antes.tipo && agora.tipo && antes.tipo !== agora.tipo) return { resultado: 'neutro', texto: 'Carga anotada de outro jeito' };
  const a = antes.cargas, b = agora.cargas;
  if (a.length !== b.length || a.some((c, i) => (c === null) !== (b[i] === null))) return { resultado: 'neutro', texto: 'Sem comparação' };
  const difs = b.map((c, i) => Math.sign((c ?? 0) - (a[i] ?? 0)));
  if (difs.includes(1) && difs.includes(-1)) return { resultado: 'misto', texto: 'Cargas diferentes' };
  const carga = difs.find(d => d) ?? 0;
  // Série a mais ou a menos não vira evolução nem queda: compara as que existem nos dois dias.
  const n = Math.min(antes.feitas?.length ?? 0, agora.feitas?.length ?? 0);
  const total = g => g.feitas.slice(0, n).reduce((s, f) => s + soma(f), 0);
  const reps = n ? Math.sign(total(agora) - total(antes)) : 0;
  const tempo = agora.alvo[0] === 't';
  if (carga > 0) return reps < 0 ? { resultado: 'misto', texto: `Mais carga, menos ${tempo ? 'tempo' : 'repetições'}` } : { resultado: 'subiu', texto: 'Subiu a carga' };
  if (carga < 0) return reps > 0 ? { resultado: 'misto', texto: `Menos carga, mais ${tempo ? 'tempo' : 'repetições'}` } : { resultado: 'abaixo', texto: 'Abaixo do último' };
  if (reps > 0) return { resultado: 'mais', texto: tempo ? 'Mais tempo' : 'Mais repetições' };
  if (reps < 0) return { resultado: 'abaixo', texto: 'Abaixo do último' };
  return { resultado: 'igual', texto: 'Igual' };
}

// [{ alvo, dias: [{ data, tipo, cargas, feitas, resultado, texto }] }], com os grupos da ficha primeiro e os dias do mais novo para o mais antigo.
export function evolucao(ex) {
  const porAlvo = new Map(alvos(ex.grupos).map(a => [a, []]));
  for (const h of ex.historico) {
    for (const g of h.grupos ?? []) {
      if (!porAlvo.has(g.alvo)) porAlvo.set(g.alvo, []);
      const dias = porAlvo.get(g.alvo);
      const dia = { ...g, data: h.data, tipo: h.tipo };
      dias.push({ ...dia, ...(dias.length ? comparar(dias.at(-1), dia) : { resultado: 'primeiro', texto: 'Primeiro registro' }) });
    }
  }
  return [...porAlvo].filter(([, dias]) => dias.length).map(([alvo, dias]) => ({ alvo, dias: dias.reverse() }));
}

// Frase sobre o último treino do exercício, ou null se ainda não há com o que comparar.
export function resumoEvolucao(ex) {
  const data = ex.historico.findLast(h => h.grupos)?.data;
  const ultimos = evolucao(ex).filter(e => e.dias[0].data === data && e.dias[0].resultado !== 'primeiro').map(e => ({ alvo: e.alvo, ...e.dias[0], antes: e.dias[1] }));
  if (!ultimos.length) return null;
  const subiram = ultimos.filter(u => u.resultado === 'subiu' || u.resultado === 'mais');
  const cairam = ultimos.filter(u => u.resultado === 'abaixo');
  const detalhe = u => {
    const sufixo = TIPOS_CARGA[u.tipo ?? ex.tipo].sufixo;
    if (u.resultado === 'subiu') return `De ${textoCarga(u.antes.cargas).replace(' kg', '')} para ${textoCarga(u.cargas)}${sufixo} nas ${nomeDoAlvo(u.alvo)}.`.replace(/nas (drop|cluster|isometria)/, 'no $1');
    return `${textoFeitas(u.alvo, u.feitas)}${u.alvo[0] === 't' ? '' : ' repetições'}, contra ${textoFeitas(u.alvo, u.antes.feitas)} no treino anterior.`;
  };
  if (subiram.length) {
    const onde = nomeDoAlvo(subiram[0].alvo);
    return {
      titulo: cairam.length ? 'Evoluiu em parte' : subiram.length > 1 ? 'Evoluiu neste exercício' : /^séries/.test(onde) ? `Evoluiu nas ${onde}` : `Evoluiu no ${onde}`.replace('no isometria', 'na isometria'),
      detalhe: subiram.map(detalhe).join(' '),
    };
  }
  if (cairam.length) return { titulo: 'Abaixo do último treino', detalhe: 'Acontece. O próximo treino mostra para onde vai.' };
  const misto = ultimos.find(u => u.resultado === 'misto');
  if (misto) return { titulo: misto.texto, detalhe: 'Compare de novo no próximo treino.' };
  return ultimos.some(u => u.resultado === 'igual') ? { titulo: 'Manteve o último treino', detalhe: 'Mesma carga e mesmas repetições.' } : null;
}

// Pontos do gráfico: a maior carga de cada dia. Dias anotados de outro jeito ficam de fora.
export function pontosDeCarga(ex) {
  return ex.historico.filter(h => h.grupos && (!h.tipo || h.tipo === ex.tipo))
    .map(h => ({ data: h.data, valor: Math.max(...h.grupos.flatMap(g => g.cargas).filter(c => c !== null)) }))
    .filter(p => Number.isFinite(p.valor));
}
