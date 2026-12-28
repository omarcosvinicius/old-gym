// Telas do app "Old Academy". As regras ficam em logica.js.
import * as L from './logica.js';
import { criarCliente, criarSincronizador } from './nuvem.js';
import { SENHA_MINIMA, criarCofre, criarConta } from './conta.js';
import * as C from './cripto.js';
import { graficoLinha } from './grafico.js';
import { criarDescanso, manterTelaLigada, prepararSom } from './descanso.js';
import { SUPABASE_URL, SUPABASE_CHAVE } from './config.js';

const CHAVE = 'meu-treino-dados';
const CHAVE_ANDAMENTO = 'meu-treino-andamento'; // treino em curso: fica só neste aparelho
const ABAS = { treinos: 'Treinos', calendario: 'Calendário', avaliacoes: 'Avaliações', dados: 'Conta' };

const hoje = new Date();
const ui = { aba: 'treinos', treino: 'A', ano: hoje.getFullYear(), mes: hoje.getMonth() + 1, avaliacao: null, medida: 'peso', treinando: false };
let estado = carregar();
let andamento = carregarAndamento();

// ---------- Guardar no aparelho ----------
function carregar() {
  const texto = localStorage.getItem(CHAVE);
  if (!texto) return L.estadoInicial();
  try {
    return L.normalizarEstado(JSON.parse(texto));
  } catch {
    localStorage.setItem(CHAVE + '-copia-com-erro', texto);
    return L.estadoInicial();
  }
}

function guardarNoAparelho() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
  } catch {
    alert('Não foi possível salvar no aparelho. Faça um backup agora.');
  }
}

function salvar() {
  guardarNoAparelho();
  if (!sinc) return;
  sinc.marcarAlterado();
  clearTimeout(esperaEnvio);
  esperaEnvio = setTimeout(sincronizar, 1500);
}

function carregarAndamento() {
  try {
    return L.normalizarAndamento(JSON.parse(localStorage.getItem(CHAVE_ANDAMENTO)), estado);
  } catch {
    return null;
  }
}

function guardarAndamento(novo) {
  andamento = novo;
  try {
    if (novo) localStorage.setItem(CHAVE_ANDAMENTO, JSON.stringify(novo));
    else localStorage.removeItem(CHAVE_ANDAMENTO);
  } catch { /* sem espaço: o treino segue, só não sobrevive a fechar o app */ }
}

// ---------- Nuvem ----------
let esperaEnvio;
let situacao = { tipo: '', texto: '' };
let responderConflito = null;
let ocupado = false; // entrando ou trocando a senha: a sincronização espera

const cliente = SUPABASE_URL && SUPABASE_CHAVE
  ? criarCliente({ url: SUPABASE_URL, chave: SUPABASE_CHAVE, armazem: localStorage }) : null;
const cofre = cliente && criarCofre();
const conta = cliente && criarConta({
  cliente,
  cofre,
  conferirDono: usuario => {
    const dono = sinc.estado().usuario;
    if (dono && dono !== usuario) throw new Error('Este aparelho tem dados de outra conta. Use antes "Sair e apagar deste aparelho".');
  },
});
const sinc = cliente && criarSincronizador({
  cliente,
  armazem: localStorage,
  cifrar: (d, u) => conta.cifrar(d, u),
  decifrar: (d, u) => conta.decifrar(d, u),
  lerLocal: () => estado,
  aplicar: dados => { estado = dados; guardarNoAparelho(); render(); },
  validar: L.normalizarEstado,
  temConteudo: L.temConteudo,
  escolher: perguntarConflito,
  avisar: (tipo, texto = '') => {
    situacao = { tipo, texto };
    if (ui.aba === 'dados') render();
  },
});

function sincronizar() {
  clearTimeout(esperaEnvio);
  if (!ocupado && cliente?.sessao()) return sinc.sincronizar();
}

function perguntarConflito(local, nuvem) {
  if (!$('#modal').hidden) return null; // não fecha um formulário aberto; pergunta na próxima vez
  abrirModal(`
    <h2>Qual cópia dos dados vale?</h2>
    <p>Este aparelho e a nuvem têm dados diferentes. A cópia que você não escolher será substituída.</p>
    <div class="escolha">
      <button class="botao" data-acao="conflito" data-id="aparelho">Usar a deste aparelho<br><small>${L.resumoDados(local)}</small></button>
      <button class="botao" data-acao="conflito" data-id="nuvem">Usar a da nuvem<br><small>${L.resumoDados(nuvem)}</small></button>
    </div>
    <p class="dica">Na dúvida, exporte antes um backup deste aparelho.</p>
    <div class="botoes">
      <button class="botao" data-acao="exportar">Exportar backup</button>
      <button class="botao" data-acao="fechar-modal">Decidir depois</button>
    </div>`);
  return new Promise(ok => { responderConflito = ok; });
}

// Formulário de conta: mostra o erro no próprio formulário e trava o botão enquanto espera.
function formConta({ titulo, explicacao = '', campos, botao, extra = '', aoEnviar }) {
  abrirModal(`
    <h2>${titulo}</h2>
    ${explicacao ? `<p class="explica">${explicacao}</p>` : ''}
    <form id="form-conta">
      ${campos}
      <p class="erro" role="alert"></p>
      <div class="botoes">
        <button type="button" class="botao" data-acao="fechar-modal">Cancelar</button>
        <button type="submit" class="botao principal">${botao}</button>
      </div>
      ${extra}
    </form>`);
  const form = $('#form-conta');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (ocupado) return;
    const enviar = form.querySelector('[type=submit]');
    const erro = form.querySelector('.erro');
    ocupado = true;
    enviar.disabled = true;
    enviar.textContent = 'Aguarde…';
    erro.textContent = '';
    try {
      await aoEnviar(Object.fromEntries(new FormData(form)));
    } catch (err) {
      erro.textContent = err.message;
      const codigo = form.querySelector('#campo-codigo');
      if (err.tipo === 'codigo' && codigo) codigo.hidden = false;
    } finally {
      ocupado = false;
      enviar.disabled = false;
      enviar.textContent = botao;
      if (ui.aba === 'dados') render();
      sincronizar();
    }
  });
}

const campoSenha = (nome, rotulo, tipo) =>
  `<label>${rotulo}<input type="password" name="${nome}" autocomplete="${tipo}" required></label>`;
const campoEmail = '<label>E-mail<input type="email" name="email" autocomplete="username" autocapitalize="none" required></label>';
const avisoSenha = `Use uma frase com pelo menos ${SENHA_MINIMA} caracteres. Ela tranca os seus dados e ninguém consegue vê-la, nem quem criou o app.`;

function conferirRepetida(d) {
  if (d.nova !== d.repetida) throw new Error('As duas senhas novas estão diferentes.');
}

function depoisDeEntrar(r) {
  // Conta preparada agora: o que estiver neste aparelho é o que vale.
  if (r.nova) sinc.esquecer();
  if (r.codigo) mostrarCodigo(r.codigo);
  else fecharModal();
}

function formEntrar() {
  formConta({
    titulo: 'Entrar',
    campos: campoEmail + campoSenha('senha', 'Senha', 'current-password'),
    botao: 'Entrar',
    extra: '<button type="button" class="botao texto" data-acao="primeiro-acesso">Primeiro acesso ou esqueci a senha</button>',
    aoEnviar: async d => depoisDeEntrar(await conta.entrar(d.email, d.senha)),
  });
}

function formPrimeiroAcesso() {
  formConta({
    titulo: 'Criar minha senha',
    explicacao: `Entre com a senha provisória que você recebeu e escolha a sua. ${avisoSenha}`,
    campos: campoEmail + campoSenha('provisoria', 'Senha provisória', 'off')
      + campoSenha('nova', 'Senha nova', 'new-password') + campoSenha('repetida', 'Repita a senha nova', 'new-password')
      + '<label id="campo-codigo" hidden>Código de recuperação<input name="codigo" autocomplete="off" autocapitalize="characters"></label>',
    botao: 'Criar senha',
    aoEnviar: async d => {
      conferirRepetida(d);
      depoisDeEntrar(await conta.primeiroAcesso(d.email, d.provisoria, d.nova, d.codigo));
    },
  });
}

function formTrocarSenha() {
  const { email } = cliente.sessao();
  formConta({
    titulo: 'Trocar a senha',
    explicacao: avisoSenha,
    campos: campoSenha('atual', 'Senha atual', 'current-password')
      + campoSenha('nova', 'Senha nova', 'new-password') + campoSenha('repetida', 'Repita a senha nova', 'new-password'),
    botao: 'Trocar senha',
    aoEnviar: async d => {
      conferirRepetida(d);
      await conta.trocarSenha(email, d.atual, d.nova);
      fecharModal();
      alert('Senha trocada.');
    },
  });
}

function formNovoCodigo() {
  const { email } = cliente.sessao();
  formConta({
    titulo: 'Novo código de recuperação',
    explicacao: 'O código antigo deixa de funcionar.',
    campos: campoSenha('senha', 'Sua senha', 'current-password'),
    botao: 'Gerar código',
    aoEnviar: async d => mostrarCodigo(await conta.novoCodigo(email, d.senha)),
  });
}

function mostrarCodigo(codigo) {
  abrirModal(`
    <h2>Guarde este código</h2>
    <p class="codigo" translate="no">${esc(codigo)}</p>
    <p class="explica">Se você esquecer a senha, só ele abre os seus dados. <strong>Sem a senha e sem o código, ninguém recupera nada.</strong>
      Anote em papel ou num gerenciador de senhas. Ele não será mostrado de novo.</p>
    <div class="botoes">
      <button class="botao" data-acao="copiar-codigo" data-id="${esc(codigo)}">Copiar</button>
      <button class="botao principal" data-acao="codigo-guardado">Já guardei</button>
    </div>`);
  $('#modal').dataset.fixo = 'sim'; // tocar fora não fecha
}

async function sairDaConta() {
  if (sinc.estado().pendente) await sincronizar();
  const aviso = sinc.estado().pendente
    ? 'ATENÇÃO: há alterações que ainda NÃO foram para a nuvem e serão PERDIDAS. Sair mesmo assim?'
    : 'Sair da conta? Os dados saem deste aparelho e continuam na nuvem.';
  if (!confirm(aviso)) return;
  clearTimeout(esperaEnvio);
  const saida = Promise.all([cliente.sair(), cofre.apagar()]);
  sinc.esquecer();
  localStorage.removeItem(CHAVE);
  localStorage.removeItem(CHAVE + '-copia-com-erro');
  encerrarAndamento();
  estado = L.estadoInicial();
  ui.avaliacao = null;
  situacao = { tipo: '', texto: '' };
  render();
  await saida;
}

if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

// ---------- Ajudantes ----------
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, unidade = '') => (v == null ? '—' : `${L.formatarNumero(v)}${unidade ? ' ' + unidade : ''}`);
const fmtDif = d => (d == null ? '—' : d === 0 ? '0' : (d > 0 ? '+' : '−') + L.formatarNumero(Math.abs(d)));

function abrirModal(html) {
  const m = $('#modal');
  m.innerHTML = `<div class="folha" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden = false;
  document.body.classList.add('com-modal');
}

function fecharModal() {
  const m = $('#modal');
  m.hidden = true;
  delete m.dataset.fixo;
  m.innerHTML = '';
  document.body.classList.remove('com-modal');
  responderConflito?.(null);
  responderConflito = null;
}

// ---------- Desenho das telas ----------
function render() {
  // Os dados podem ter mudado (nuvem ou backup): o treino em curso só vale se ainda existir.
  if (!estado.treinos.some(t => t.id === ui.treino)) ui.treino = 'A';
  if (andamento) andamento = L.normalizarAndamento(andamento, estado);
  if (!andamento) ui.treinando = false;
  manterTelaLigada(ui.treinando);
  $('#titulo').textContent = ABAS[ui.aba];
  document.querySelectorAll('#abas button').forEach(b => {
    const ativa = b.dataset.aba === ui.aba;
    b.classList.toggle('ativa', ativa);
    if (ativa) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  let html;
  if (ui.aba === 'treinos') html = ui.treinando ? telaTreinando() : telaTreinos();
  else if (ui.aba === 'calendario') html = telaCalendario();
  else if (ui.aba === 'avaliacoes') html = ui.avaliacao ? telaAvaliacao() : telaAvaliacoes();
  else html = telaDados();
  $('#conteudo').innerHTML = html;
}

function trocarAba(aba) {
  if (!ABAS[aba]) return;
  ui.aba = aba;
  ui.avaliacao = null;
  history.replaceState(null, '', '#' + aba);
  render();
  window.scrollTo(0, 0);
}

// --- Treinos ---
function telaTreinos() {
  const t = L.acharTreino(estado, ui.treino);
  const ultimo = t.exercicios.length - 1;
  const ids = estado.treinos.map(x => x.id);
  const itens = t.exercicios.map((ex, i) => `
    <li class="cartao exercicio t${t.id}">
      <div class="ex-topo">
        <span class="ex-num">${i + 1}</span>
        <div class="ex-info">
          <strong>${esc(ex.nome)}</strong>
          ${L.descricaoSeries(ex) ? `<span class="ex-meta">${esc(L.descricaoSeries(ex))}</span>` : ''}
          ${ex.obs ? `<p class="ex-obs">${esc(ex.obs)}</p>` : ''}
        </div>
      </div>
      <div class="ex-acoes">
        ${ex.historico.length ? `<button data-acao="cargas" data-id="${ex.id}">Cargas</button>` : ''}
        <button data-acao="subir" data-id="${ex.id}" ${i === 0 ? 'disabled' : ''} aria-label="Mover para cima">↑</button>
        <button data-acao="descer" data-id="${ex.id}" ${i === ultimo ? 'disabled' : ''} aria-label="Mover para baixo">↓</button>
        <button data-acao="editar-exercicio" data-id="${ex.id}">Editar</button>
      </div>
    </li>`).join('');

  return `
    <div class="segmentos">
      ${ids.map(id => `<button class="seg t${id}${id === ui.treino ? ' ativo' : ''}" data-acao="escolher-treino" data-id="${id}" aria-label="Treino ${id}" aria-pressed="${id === ui.treino}">${ids.length > 3 ? id : `Treino ${id}`}</button>`).join('')}
      ${ids.length < L.TREINOS_IDS.length ? '<button class="seg mais" data-acao="novo-treino" aria-label="Criar mais um treino">+</button>' : ''}
    </div>
    <label class="cartao foco">
      <span>Foco do treino ${t.id}</span>
      <input id="foco" value="${esc(t.foco)}" placeholder="Ex.: Peito, ombro e tríceps" maxlength="80">
    </label>
    ${andamento
      ? `<button class="botao grande iniciar t${andamento.treino}" data-acao="continuar-treino">Continuar treino ${andamento.treino}</button>`
      : itens ? `<button class="botao grande iniciar t${t.id}" data-acao="iniciar-treino">Iniciar treino ${t.id}</button>` : ''}
    ${itens
      ? `<ol class="lista">${itens}</ol>`
      : `<p class="vazio">Nenhum exercício no Treino ${t.id}.<br>Toque em “Adicionar exercício”.</p>`}
    <button class="botao principal" data-acao="novo-exercicio">+ Adicionar exercício</button>
    ${L.TREINOS_FIXOS.includes(t.id) ? '' : `<button class="botao perigo" data-acao="excluir-treino">Excluir treino ${t.id}</button>`}`;
}

// --- Modo treino ---
function telaTreinando() {
  const t = L.acharTreino(estado, andamento.treino);
  const p = L.progresso(estado, andamento);
  const itens = t.exercicios.map((ex, i) => {
    const total = L.totalSeries(ex);
    const feitas = L.seriesFeitas(andamento, ex);
    const completo = feitas === total;
    const serie = total > 1 ? `Concluir série ${feitas + 1} de ${total}` : 'Concluir';
    return `
    <li class="cartao exercicio t${t.id}${completo ? ' completo' : ''}">
      <div class="ex-topo">
        <span class="ex-num">${completo ? '✓' : i + 1}</span>
        <div class="ex-info">
          <strong>${esc(ex.nome)}</strong>
          ${L.descricaoSeries({ ...ex, carga: '' }) ? `<span class="ex-meta">${esc(L.descricaoSeries({ ...ex, carga: '' }))}</span>` : ''}
          ${ex.obs ? `<p class="ex-obs">${esc(ex.obs)}</p>` : ''}
        </div>
      </div>
      <label class="carga">Carga<input data-carga="${ex.id}" value="${esc(ex.carga)}" placeholder="Ex.: 20 kg" autocomplete="off" enterkeyhint="done"></label>
      <div class="botoes">
        ${feitas ? `<button class="botao" data-acao="desfazer-serie" data-id="${ex.id}">Desfazer</button>` : ''}
        ${completo ? '' : `<button class="botao grande t${t.id}" data-acao="fazer-serie" data-id="${ex.id}">${serie}</button>`}
      </div>
    </li>`;
  }).join('');
  return `
    <button class="voltar" data-acao="ver-ficha">‹ Ver a ficha</button>
    <h2 class="data-av">Treino ${t.id}${t.foco ? ` · ${esc(t.foco)}` : ''}</h2>
    <p class="progresso" role="status">${p.completos} de ${p.total} exercício${p.total === 1 ? '' : 's'} feito${p.total === 1 ? '' : 's'}</p>
    <label class="cartao foco">
      <span>Descanso entre as séries</span>
      <select id="tempo-descanso">${L.DESCANSOS.map(s =>
        `<option value="${s}"${s === estado.descanso ? ' selected' : ''}>${s % 60 ? `${s} segundos` : `${s / 60} minuto${s === 60 ? '' : 's'}`}</option>`).join('')}</select>
    </label>
    <ol class="lista">${itens}</ol>
    <button class="botao principal" data-acao="concluir-treino">Concluir treino</button>
    <button class="botao perigo" data-acao="cancelar-treino">Cancelar treino</button>`;
}

const descanso = criarDescanso((texto, acabou) => {
  const barra = $('#descanso');
  barra.hidden = texto === null;
  barra.classList.toggle('acabou', Boolean(acabou));
  document.body.classList.toggle('com-descanso', texto !== null);
  if (texto === null) return;
  $('#descanso-tempo').textContent = texto;
  $('#descanso-rotulo').hidden = Boolean(acabou);
  $('#descanso [data-acao=mais-descanso]').hidden = Boolean(acabou);
  $('#descanso [data-acao=pular-descanso]').textContent = acabou ? 'Ok' : 'Pular';
});

function descansarAte(fim) {
  if (!andamento) return;
  andamento.fim = fim;
  guardarAndamento(andamento);
  if (fim) descanso.iniciar(fim);
  else descanso.parar();
}

function encerrarAndamento() {
  guardarAndamento(null);
  ui.treinando = false;
  descanso.parar();
}

function mudarSerie(id, delta) {
  const ex = L.acharTreino(estado, andamento.treino).exercicios.find(x => x.id === id);
  L.mudarSerie(andamento, ex, delta);
  const p = L.progresso(estado, andamento);
  descansarAte(delta > 0 && p.completos < p.total ? Date.now() + estado.descanso * 1000 : null);
  render();
}

function mudarCarga(id, carga) {
  const ex = L.acharTreino(estado, andamento.treino).exercicios.find(x => x.id === id);
  if (!ex) return;
  L.editarExercicio(estado, andamento.treino, id, { ...ex, carga });
  salvar();
}

function concluirTreino() {
  const { treino, data } = andamento;
  const p = L.progresso(estado, andamento);
  if (!p.iniciados) {
    alert('Marque pelo menos uma série antes de concluir.');
    return;
  }
  const falta = p.total - p.completos;
  if (falta && !confirm(`${falta === 1 ? 'Falta 1 exercício' : `Faltam ${falta} exercícios`} para completar. Concluir mesmo assim?`)) return;
  const marcado = estado.registros[data];
  if (marcado && marcado !== treino && !confirm(`O dia ${L.dataBR(data)} já está marcado com o treino ${marcado}. Trocar para o ${treino}?`)) return;
  L.concluirAndamento(estado, andamento);
  encerrarAndamento();
  salvar();
  render();
  window.scrollTo(0, 0);
  alert(`Treino ${treino} concluído e marcado no calendário.`);
}

// --- Gráficos ---
// O valor aparece em texto acima do gráfico; tocar num ponto troca o valor mostrado.
function cartaoGrafico(pontos, medida) {
  const ultimo = pontos.at(-1);
  return `<div class="graf">
    <p class="graf-valor" role="status">${L.dataBR(ultimo.data)}: ${fmt(ultimo.valor, medida.unidade)}</p>
    ${graficoLinha(pontos, medida)}
  </div>`;
}

function escolherPonto(ponto) {
  const graf = ponto.closest('.graf');
  graf.querySelector('.escolhido')?.classList.remove('escolhido');
  ponto.classList.add('escolhido');
  graf.querySelector('.graf-valor').textContent = ponto.dataset.ponto;
}

function verCargas(id) {
  const ex = L.acharTreino(estado, ui.treino).exercicios.find(x => x.id === id);
  const pontos = ex.historico.map(h => ({ data: h.data, valor: L.numeroDaCarga(h.carga) })).filter(p => p.valor !== null);
  abrirModal(`
    <h2>Cargas · ${esc(ex.nome)}</h2>
    ${pontos.length > 1 ? cartaoGrafico(pontos, { rotulo: 'Carga', unidade: '' }) : ''}
    <table class="comparacao"><thead><tr><th>Dia</th><th>Carga</th></tr></thead>
      <tbody>${[...ex.historico].reverse().map(h => `<tr><td>${L.dataBR(h.data)}</td><td>${esc(h.carga)}</td></tr>`).join('')}</tbody></table>
    <div class="botoes"><button class="botao" data-acao="fechar-modal">Fechar</button></div>`);
}

function formExercicio(ex) {
  abrirModal(`
    <h2>${ex ? 'Editar exercício' : 'Novo exercício'} · Treino ${ui.treino}</h2>
    <form id="form-ex">
      <label>Exercício<input name="nome" value="${esc(ex?.nome)}" placeholder="Ex.: Supino reto" autocomplete="off"></label>
      <div class="duas">
        <label>Séries<input name="series" inputmode="numeric" value="${esc(ex?.series)}" placeholder="4" autocomplete="off"></label>
        <label>Repetições<input name="repeticoes" value="${esc(ex?.repeticoes)}" placeholder="10 ou 8-12" autocomplete="off"></label>
      </div>
      <label>Carga <small>(opcional)</small><input name="carga" value="${esc(ex?.carga)}" placeholder="Ex.: 20 kg" autocomplete="off"></label>
      <label>Observação<textarea name="obs" rows="3" placeholder="Ex.: descer devagar, banco na posição 3">${esc(ex?.obs)}</textarea></label>
      <div class="botoes">
        ${ex ? `<button type="button" class="botao perigo" data-acao="excluir-exercicio" data-id="${ex.id}">Excluir</button>` : ''}
        <button type="button" class="botao" data-acao="fechar-modal">Cancelar</button>
        <button type="submit" class="botao principal">Salvar</button>
      </div>
    </form>`);

  const form = $('#form-ex');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(form));
    try {
      if (ex) L.editarExercicio(estado, ui.treino, ex.id, dados);
      else L.adicionarExercicio(estado, ui.treino, dados);
      salvar();
      fecharModal();
      render();
    } catch (err) {
      alert(err.message);
    }
  });
}

// --- Calendário ---
function telaCalendario() {
  const hojeISO = L.dataISO(new Date());
  const r = L.resumoMes(estado, ui.ano, ui.mes);
  const celulas = L.gradeDoMes(ui.ano, ui.mes).map(c => {
    if (!c) return '<span class="dia vazio"></span>';
    const t = estado.registros[c.data];
    const classes = ['dia', c.data === hojeISO ? 'hoje' : '', t ? `feito t${t}` : ''].join(' ').trim();
    return `<button class="${classes}" data-acao="dia" data-data="${c.data}"><span>${c.dia}</span>${t ? `<b>${t}</b>` : ''}</button>`;
  }).join('');

  return `
    <div class="mes-nav">
      <button data-acao="mes" data-delta="-1" aria-label="Mês anterior">‹</button>
      <strong>${L.MESES[ui.mes - 1]} ${ui.ano}</strong>
      <button data-acao="mes" data-delta="1" aria-label="Próximo mês">›</button>
    </div>
    <div class="semana">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<span>${d}</span>`).join('')}</div>
    <div class="grade">${celulas}</div>
    <div class="cartao resumo">
      ${Object.keys(r).filter(k => k !== 'total').sort().map(id => `<div class="t${id}"><span class="bolinha">${id}</span> ${r[id]}×</div>`).join('')}
      <div class="total"><strong>${r.total}</strong> treino${r.total === 1 ? '' : 's'} no mês</div>
    </div>
    <p class="dica">Toque num dia para marcar o treino feito.</p>`;
}

function escolherTreinoDoDia(data) {
  const atual = estado.registros[data];
  const botoes = estado.treinos.map(({ id }) => {
    const foco = L.acharTreino(estado, id).foco;
    return `<button class="botao grande t${id}${atual === id ? ' marcado' : ''}" data-acao="marcar" data-data="${data}" data-id="${id}">
      Treino ${id}${foco ? `<small>${esc(foco)}</small>` : ''}</button>`;
  }).join('');
  abrirModal(`
    <h2>Treino de ${L.dataBR(data)}</h2>
    <div class="escolha">${botoes}</div>
    <div class="botoes">
      ${atual ? `<button class="botao perigo" data-acao="marcar" data-data="${data}" data-id="">Desmarcar</button>` : ''}
      <button class="botao" data-acao="fechar-modal">Cancelar</button>
    </div>`);
}

// --- Avaliações ---
function telaAvaliacoes() {
  const itens = L.avaliacoesOrdenadas(estado).map(av => {
    const c = L.calcularComposicao(av);
    return `<li><button class="cartao avaliacao" data-acao="abrir-avaliacao" data-id="${av.id}">
      <strong>${L.dataBR(av.data)}</strong>
      <span>Peso ${fmt(av.peso, 'kg')} · Gordura ${fmt(c.percGordura, '%')} · Massa magra ${fmt(c.massaMagra, 'kg')}</span>
    </button></li>`;
  }).join('');
  return `
    <button class="botao principal" data-acao="nova-avaliacao">+ Nova avaliação</button>
    ${cartaoEvolucao()}
    ${itens ? `<ul class="lista">${itens}</ul>` : '<p class="vazio">Nenhuma avaliação registrada.</p>'}`;
}

function cartaoEvolucao() {
  const medidas = L.medidasComEvolucao(estado);
  if (!medidas.length) return '';
  const medida = medidas.find(m => m.chave === ui.medida) ?? medidas[0];
  return `<section class="cartao evolucao">
    <label class="foco"><span>Evolução</span>
      <select id="medida">${medidas.map(m => `<option value="${m.chave}"${m === medida ? ' selected' : ''}>${m.rotulo}</option>`).join('')}</select>
    </label>
    ${cartaoGrafico(L.serieMedida(estado, medida.chave), medida)}
  </section>`;
}

function telaAvaliacao() {
  const av = estado.avaliacoes.find(a => a.id === ui.avaliacao);
  if (!av) {
    ui.avaliacao = null;
    return telaAvaliacoes();
  }
  const ant = L.avaliacaoAnterior(estado, av.id);
  let html = '';
  let secao = '';
  for (const l of L.linhasComparacao(av, ant)) {
    if (l.secao !== secao) {
      if (secao) html += '</tbody></table>';
      secao = l.secao;
      html += `<h3>${secao}</h3><table class="comparacao"><thead><tr><th></th><th>Atual</th>${ant ? '<th>Anterior</th><th>Dif.</th>' : ''}</tr></thead><tbody>`;
    }
    html += `<tr><td>${l.rotulo}${l.calculado ? ' <small>(calc.)</small>' : ''}</td><td>${fmt(l.atual, l.unidade)}</td>${
      ant ? `<td>${fmt(l.anterior, l.unidade)}</td><td>${fmtDif(l.diferenca)}</td>` : ''}</tr>`;
  }
  html += '</tbody></table>';

  return `
    <button class="voltar" data-acao="voltar">‹ Avaliações</button>
    <h2 class="data-av">Avaliação de ${L.dataBR(av.data)}</h2>
    <p class="dica">${ant ? `Comparando com a de ${L.dataBR(ant.data)}.` : 'Primeira avaliação: ainda não há com o que comparar.'}</p>
    ${html}
    ${av.obs ? `<h3>Observações</h3><p class="cartao obs">${esc(av.obs)}</p>` : ''}
    <div class="botoes">
      <button class="botao perigo" data-acao="excluir-avaliacao" data-id="${av.id}">Excluir</button>
      <button class="botao principal" data-acao="editar-avaliacao" data-id="${av.id}">Editar</button>
    </div>`;
}

function formAvaliacao(av) {
  const campo = c => `<label>${c.rotulo} <small>${c.unidade}</small>
    <input name="${c.chave}" inputmode="decimal" autocomplete="off" value="${esc(L.paraCampo(av?.[c.chave]))}"></label>`;

  abrirModal(`
    <h2>${av ? 'Editar' : 'Nova'} avaliação</h2>
    <form id="form-av" novalidate>
      <label>Data<input type="date" name="data" value="${esc(av?.data ?? L.dataISO(new Date()))}"></label>
      <h3>Composição corporal</h3>
      <div class="duas">${L.CAMPOS_BASICOS.map(campo).join('')}</div>
      <h4>Dobras cutâneas</h4>
      <div class="duas">${L.DOBRAS.map(campo).join('')}</div>
      <div class="cartao calculados">
        <div><span>Soma das dobras</span><strong id="c-soma">—</strong></div>
        <label>% Gordura<input name="percGordura" id="c-perc" inputmode="decimal" autocomplete="off" value="${esc(L.paraCampo(av?.percGordura))}"></label>
        <div><span>Peso gordo</span><strong id="c-pg">—</strong></div>
        <div><span>Massa magra</span><strong id="c-mm">—</strong></div>
      </div>
      <p class="dica">O % de gordura é calculado pelo protocolo de Faulkner (4 dobras).
        Se a avaliação da academia trouxer outro valor, digite por cima.</p>
      <h3>Perimetria</h3>
      <div class="duas">${L.CAMPOS_PERIMETRIA.map(campo).join('')}</div>
      <label>Observações<textarea name="obs" rows="3">${esc(av?.obs)}</textarea></label>
      <div class="botoes">
        <button type="button" class="botao" data-acao="fechar-modal">Cancelar</button>
        <button type="submit" class="botao principal">Salvar</button>
      </div>
    </form>`);

  const form = $('#form-av');
  const perc = $('#c-perc');
  const numeros = () => {
    const d = Object.fromEntries(new FormData(form));
    const n = {};
    for (const k of L.CAMPOS_NUMERICOS) n[k] = L.parseNumero(d[k]);
    return n;
  };
  // "manual" = o % foi digitado (ex.: valor da academia) e não deve ser recalculado.
  let manual = false;
  if (av?.percGordura != null) {
    manual = av.percGordura !== L.calcularComposicao({ ...av, percGordura: null }).percFaulkner;
  }

  function atualizar() {
    const n = numeros();
    if (!manual) perc.value = L.paraCampo(L.calcularComposicao({ ...n, percGordura: null }).percFaulkner);
    const c = L.calcularComposicao({ ...n, percGordura: L.parseNumero(perc.value) });
    $('#c-soma').textContent = fmt(c.somaDobras, 'mm');
    $('#c-pg').textContent = fmt(c.pesoGordo, 'kg');
    $('#c-mm').textContent = fmt(c.massaMagra, 'kg');
  }

  form.addEventListener('input', e => {
    if (e.target === perc) manual = perc.value.trim() !== '';
    atualizar();
  });
  atualizar();

  form.addEventListener('submit', e => {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(form));
    const todos = [...L.CAMPOS_BASICOS, ...L.DOBRAS, { chave: 'percGordura', rotulo: '% Gordura' }, ...L.CAMPOS_PERIMETRIA];
    const errado = todos.find(c => String(dados[c.chave] ?? '').trim() !== '' && L.parseNumero(dados[c.chave]) === null);
    if (errado) {
      alert(`Valor inválido em "${errado.rotulo}". Use só números (ex.: 12,5).`);
      return;
    }
    try {
      const salva = L.salvarAvaliacao(estado, { ...dados, id: av?.id });
      salvar();
      fecharModal();
      ui.avaliacao = salva.id;
      render();
      window.scrollTo(0, 0);
    } catch (err) {
      alert(err.message);
    }
  });
}

// --- Backup ---
function telaDados() {
  return `
    ${blocoConta()}
    <section class="cartao bloco">
      <h2>Backup em arquivo</h2>
      <p>${cliente?.sessao()
        ? 'Uma cópia extra, também criptografada. Para abrir, use a sua senha ou o código de recuperação.'
        : 'Os dados estão <strong>só neste aparelho</strong>, e o arquivo sai sem criptografia. Entre na conta para proteger os dois.'}</p>
      <p class="dica">Hoje: ${L.resumoDados(estado)}.</p>
      <div class="botoes">
        <button class="botao" data-acao="exportar">Exportar</button>
        <label class="botao">Importar<input type="file" id="importar" accept="application/json,.json" hidden></label>
      </div>
    </section>`;
}

function blocoConta() {
  if (!cliente) return '';
  const sessao = cliente.sessao();
  const { usuario, pendente } = sinc.estado();
  const apagar = '<button class="botao perigo" data-acao="sair">Sair e apagar deste aparelho</button>';
  if (!sessao || situacao.tipo === 'login') {
    return `
      <img class="logo" src="icones/logo.png" width="172" height="240" alt="Old Academy">
      <section class="cartao bloco">
        <h2>${usuario ? 'Entre de novo' : 'Guarde seus treinos na nuvem'}</h2>
        <p>${usuario ? 'Seu acesso expirou. Os dados continuam neste aparelho e voltam a sincronizar quando você entrar.'
          : 'Trocou de celular? É só entrar na conta. Os dados são criptografados aqui, e só você consegue abrir.'}</p>
        <button class="botao principal" data-acao="entrar">Entrar</button>
        ${usuario ? apagar : '<button class="botao" data-acao="primeiro-acesso">Primeiro acesso</button>'}
      </section>`;
  }
  const textos = {
    sincronizando: 'Sincronizando…',
    ok: 'Tudo salvo e criptografado na nuvem.',
    pendente: 'Há alterações para enviar.',
    rede: `${situacao.texto} Os dados estão salvos neste aparelho e serão enviados depois.`,
  };
  const tipo = (situacao.tipo === 'ok' || !situacao.tipo) && pendente ? 'pendente' : situacao.tipo;
  const texto = textos[tipo] ?? situacao.texto;
  return `
    <section class="cartao bloco">
      <h2>${esc(sessao.email)}</h2>
      <p id="situacao" class="sinal ${esc(tipo)}" role="status">${esc(texto)}</p>
      <button class="botao" data-acao="sincronizar">Sincronizar agora</button>
      <div class="botoes">
        <button class="botao" data-acao="trocar-senha">Trocar senha</button>
        <button class="botao" data-acao="novo-codigo">Novo código</button>
      </div>
      ${apagar}
    </section>`;
}

async function exportar() {
  const nome = `old-academy-backup-${L.dataISO(new Date())}.json`;
  let conteudo = estado;
  const sessao = cliente?.sessao();
  if (sessao) {
    try {
      conteudo = {
        app: 'meu-treino', usuario: sessao.usuario, chaves: await cliente.lerChaves(),
        cifrado: await conta.cifrar(estado, sessao.usuario),
      };
      if (!conteudo.chaves) throw new Error('A conta não tem dados na nuvem.');
    } catch (err) {
      alert(`Não foi possível criar o backup criptografado: ${err.message}`);
      return;
    }
  }
  await entregarArquivo(new File([JSON.stringify(conteudo, null, 2)], nome, { type: 'application/json' }));
}

async function entregarArquivo(arquivo, pronto = false) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: 'Backup Old Academy' });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
      // Preparar o arquivo demorou e o toque "venceu" (comum no iPhone): pede um toque novo.
      if (err.name === 'NotAllowedError' && !pronto) {
        pedirToque(arquivo);
        return;
      }
    }
  }
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement('a');
  a.href = url;
  a.download = arquivo.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function pedirToque(arquivo) {
  abrirModal(`
    <h2>Backup pronto</h2>
    <p class="explica">Escolha onde guardar o arquivo.</p>
    <div class="botoes">
      <button class="botao" data-acao="fechar-modal">Cancelar</button>
      <button class="botao principal" id="guardar-backup">Guardar arquivo</button>
    </div>`);
  $('#guardar-backup').addEventListener('click', () => { fecharModal(); entregarArquivo(arquivo, true); });
}

async function importar(input) {
  const arquivo = input.files[0];
  input.value = '';
  if (!arquivo) return;
  try {
    const lido = JSON.parse(await arquivo.text());
    if (lido?.cifrado) formAbrirBackup(lido);
    else usarBackup(lido);
  } catch (err) {
    alert('Não foi possível ler o arquivo: ' + err.message);
  }
}

function usarBackup(dados) {
  const novo = L.normalizarEstado(dados);
  if (!confirm(`Importar este backup (${L.resumoDados(novo)})? Os dados atuais serão substituídos.`)) return;
  estado = novo;
  ui.avaliacao = null;
  salvar();
  render();
  alert('Backup importado.');
}

function formAbrirBackup(b) {
  formConta({
    titulo: 'Abrir backup',
    explicacao: 'Digite a senha que você usava quando fez o backup, ou o código de recuperação.',
    campos: campoSenha('segredo', 'Senha ou código', 'off'),
    botao: 'Abrir',
    aoEnviar: async d => {
      const mestra = await C.abrirComSegredo(b.chaves, d.segredo, b.usuario);
      if (!mestra) throw new Error('A senha ou o código não abre este arquivo.');
      const dados = await C.decifrar(await C.importarMestra(mestra), b.cifrado, b.usuario);
      fecharModal();
      usarBackup(dados);
    },
  });
}

// ---------- Eventos ----------
document.addEventListener('click', e => {
  if (e.target.id === 'modal') {
    if (!e.target.dataset.fixo && !ocupado) fecharModal();
    return;
  }
  const ponto = e.target.closest('[data-ponto]');
  if (ponto) {
    escolherPonto(ponto);
    return;
  }
  const alvo = e.target.closest('[data-acao], #abas button[data-aba]');
  if (!alvo) return;
  if (alvo.dataset.aba) {
    trocarAba(alvo.dataset.aba);
    return;
  }
  const { acao, id, data, delta } = alvo.dataset;
  switch (acao) {
    case 'escolher-treino': ui.treino = id; render(); break;
    case 'novo-treino': ui.treino = L.adicionarTreino(estado); salvar(); render(); break;
    case 'excluir-treino':
      if (confirm(`Excluir o treino ${ui.treino} e os exercícios dele? Os dias já marcados continuam no calendário.`)) {
        if (andamento?.treino === ui.treino) encerrarAndamento();
        L.removerTreino(estado, ui.treino);
        salvar(); render(); window.scrollTo(0, 0);
      }
      break;
    case 'iniciar-treino':
      guardarAndamento(L.iniciarAndamento(ui.treino, L.dataISO(new Date())));
      ui.treinando = true; prepararSom(); render(); window.scrollTo(0, 0);
      break;
    case 'continuar-treino':
      ui.treino = andamento.treino; ui.treinando = true; prepararSom(); render(); window.scrollTo(0, 0);
      break;
    case 'ver-ficha': ui.treinando = false; render(); window.scrollTo(0, 0); break;
    case 'fazer-serie': prepararSom(); mudarSerie(id, 1); break;
    case 'desfazer-serie': mudarSerie(id, -1); break;
    case 'mais-descanso': if (andamento?.fim) descansarAte(andamento.fim + 15000); break;
    case 'pular-descanso': descanso.parar(); descansarAte(null); break;
    case 'concluir-treino': concluirTreino(); break;
    case 'cancelar-treino':
      if (confirm('Cancelar este treino? As séries marcadas serão perdidas.')) { encerrarAndamento(); render(); window.scrollTo(0, 0); }
      break;
    case 'cargas': verCargas(id); break;
    case 'novo-exercicio': formExercicio(null); break;
    case 'editar-exercicio':
      formExercicio(L.acharTreino(estado, ui.treino).exercicios.find(x => x.id === id));
      break;
    case 'excluir-exercicio':
      if (confirm('Excluir este exercício?')) {
        L.removerExercicio(estado, ui.treino, id);
        salvar(); fecharModal(); render();
      }
      break;
    case 'subir':
    case 'descer':
      L.moverExercicio(estado, ui.treino, id, acao === 'subir' ? -1 : 1);
      salvar(); render();
      break;
    case 'mes': Object.assign(ui, L.mudarMes(ui.ano, ui.mes, Number(delta))); render(); break;
    case 'dia': escolherTreinoDoDia(data); break;
    case 'marcar': L.marcarDia(estado, data, id || null); salvar(); fecharModal(); render(); break;
    case 'nova-avaliacao': formAvaliacao(null); break;
    case 'abrir-avaliacao': ui.avaliacao = id; render(); window.scrollTo(0, 0); break;
    case 'voltar': ui.avaliacao = null; render(); break;
    case 'editar-avaliacao': formAvaliacao(estado.avaliacoes.find(a => a.id === id)); break;
    case 'excluir-avaliacao':
      if (confirm('Excluir esta avaliação?')) {
        L.removerAvaliacao(estado, id);
        ui.avaliacao = null;
        salvar(); render();
      }
      break;
    case 'exportar': exportar(); break;
    case 'entrar': formEntrar(); break;
    case 'primeiro-acesso': formPrimeiroAcesso(); break;
    case 'trocar-senha': formTrocarSenha(); break;
    case 'novo-codigo': formNovoCodigo(); break;
    case 'copiar-codigo': navigator.clipboard.writeText(id).then(() => { alvo.textContent = 'Copiado'; }, () => {}); break;
    case 'codigo-guardado':
      if (confirm('Guardou mesmo? O código não será mostrado de novo.')) fecharModal();
      break;
    case 'sincronizar': sincronizar(); break;
    case 'sair': sairDaConta(); break;
    case 'conflito': {
      const responder = responderConflito;
      responderConflito = null;
      fecharModal();
      responder?.(id);
      break;
    }
    case 'fechar-modal': if (!ocupado) fecharModal(); break;
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'foco') {
    L.definirFoco(estado, ui.treino, e.target.value);
    salvar();
  }
  if (e.target.id === 'importar') importar(e.target);
  if (e.target.id === 'medida') { ui.medida = e.target.value; render(); }
  if (e.target.id === 'tempo-descanso') { L.definirDescanso(estado, e.target.value); salvar(); }
  if (e.target.dataset.carga && andamento) mudarCarga(e.target.dataset.carga, e.target.value);
});

// Com mouse, passar por cima já mostra o valor do ponto.
document.addEventListener('pointerover', e => {
  const ponto = e.pointerType === 'mouse' && e.target.closest('[data-ponto]');
  if (ponto) escolherPonto(ponto);
});

// ---------- Início ----------
const abaInicial = location.hash.slice(1);
if (ABAS[abaInicial]) ui.aba = abaInicial;
ui.treinando = Boolean(andamento); // o celular pode ter fechado o app no meio do treino
render();
// Se o abertura.js não carregou, a tela de abertura ficaria parada na frente do app.
document.querySelector('#abertura:not([data-ativa])')?.remove();
if (andamento?.fim) descanso.iniciar(andamento.fim);

sincronizar();
window.addEventListener('online', sincronizar);
document.addEventListener('visibilitychange', sincronizar);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
