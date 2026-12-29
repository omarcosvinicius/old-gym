// Telas do app "Old Academy". As regras ficam em logica.js.
import * as L from './logica.js';
import * as R from './resumo.js';
import { criarCliente, criarSincronizador } from './nuvem.js';
import { SENHA_MINIMA, criarCofre, criarConta } from './conta.js';
import * as C from './cripto.js';
import { graficoLinha } from './grafico.js';
import { criarDescanso, manterTelaLigada, prepararSom } from './descanso.js';
import { SUPABASE_URL, SUPABASE_CHAVE } from './config.js';

const CHAVE = 'meu-treino-dados';
const CHAVE_ANDAMENTO = 'meu-treino-andamento'; // treino em curso: fica só neste aparelho
const ABAS = ['treinos', 'calendario', 'avaliacoes', 'dados'];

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
    avisar('Não foi possível salvar no aparelho', 'Faça um backup agora, na aba Conta.');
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
    if (ui.aba === 'dados' || telaInicial()) render(); // acesso recusado: volta para a tela de entrar
  },
});

function sincronizar() {
  clearTimeout(esperaEnvio);
  if (!ocupado && cliente?.sessao()) return sinc.sincronizar();
}

function perguntarConflito(local, nuvem) {
  // Não fecha um formulário nem uma confirmação aberta; pergunta na próxima vez.
  if (!$('#modal').hidden || !$('#aviso').hidden) return null;
  abrirModal(`
    <h2>Qual cópia dos dados vale?</h2>
    <p>Este aparelho e a nuvem têm dados diferentes. A cópia que você não escolher será substituída.</p>
    <button class="botao vazado" data-acao="conflito" data-id="aparelho">Usar a deste aparelho<small>${L.resumoDados(local)}</small></button>
    <button class="botao vazado" data-acao="conflito" data-id="nuvem">Usar a da nuvem<small>${L.resumoDados(nuvem)}</small></button>
    <p class="suave">Na dúvida, exporte antes um backup deste aparelho.</p>
    <div class="botoes">
      <button class="botao vazado" data-acao="exportar">Exportar backup</button>
      <button class="botao vazado" data-acao="fechar-modal">Decidir depois</button>
    </div>`);
  return new Promise(ok => { responderConflito = ok; });
}

// Formulário de conta: mostra o erro no próprio formulário e trava o botão enquanto espera.
function formConta({ titulo, explicacao = '', campos, botao, extra = '', aoEnviar }) {
  abrirModal(`
    ${cabecalho(titulo)}
    ${explicacao ? `<p class="suave">${explicacao}</p>` : ''}
    <form id="form-conta">
      <p class="erro" role="alert"></p>
      ${campos}
      <button type="submit" class="botao">${botao}</button>
      ${extra}
    </form>`);
  const form = $('#form-conta');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (ocupado) return;
    const enviar = form.querySelector('[type=submit]');
    ocupado = true;
    enviar.disabled = true;
    enviar.textContent = 'Aguarde…';
    mostrarErro(form, '');
    try {
      await aoEnviar(Object.fromEntries(new FormData(form)));
    } catch (err) {
      mostrarErro(form, err.message);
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
    extra: '<button type="button" class="botao vazado" data-acao="primeiro-acesso">Primeiro acesso ou esqueci a senha</button>',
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
      avisar('Senha trocada', 'Use a senha nova na próxima vez que entrar.');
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
    <p>Se você esquecer a senha, só ele abre os seus dados. <strong>Sem a senha e sem o código, ninguém recupera nada.</strong>
    </p>
    <p class="suave">Anote em papel ou num gerenciador de senhas. Ele não será mostrado de novo.</p>
    <div class="botoes">
      <button class="botao vazado" data-acao="copiar-codigo" data-id="${esc(codigo)}">Copiar</button>
      <button class="botao" data-acao="codigo-guardado">Já guardei</button>
    </div>`);
  $('#modal').dataset.fixo = 'sim'; // tocar fora não fecha
}

async function sairDaConta() {
  if (sinc.estado().pendente) await sincronizar();
  const { pendente } = sinc.estado();
  if (!await confirmar(pendente ? 'Sair e perder alterações?' : 'Sair da conta?', pendente
    ? 'ATENÇÃO: há alterações que ainda NÃO foram para a nuvem e serão PERDIDAS.'
    : 'Os dados saem deste aparelho e continuam na nuvem.', 'Sair', true)) return;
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

const cabecalho = titulo => `<div class="linha"><h2>${titulo}</h2><button type="button" class="mini" data-acao="fechar-modal">Fechar</button></div>`;

function mostrarErro(form, texto) {
  const erro = form.querySelector('.erro');
  erro.textContent = texto;
  if (texto) form.closest('.folha').scrollTo(0, 0); // o erro fica no topo da janela
}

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

// Avisos e confirmações: ficam por cima de tudo e não desmancham o formulário que estiver aberto.
// Enquanto a pessoa decide, a sincronização pode trocar os dados: quem chama confere de novo depois.
let responderAviso = null;

function abrirAviso(titulo, texto, botoes) {
  responderAviso?.(false);
  const a = $('#aviso');
  a.innerHTML = `<div class="folha" role="alertdialog" aria-modal="true" aria-labelledby="aviso-titulo" aria-describedby="aviso-texto">
    <h2 id="aviso-titulo">${esc(titulo)}</h2><p id="aviso-texto">${esc(texto)}</p><div class="botoes">${botoes}</div></div>`;
  a.hidden = false;
  a.querySelector('button').focus();
  return new Promise(ok => { responderAviso = ok; });
}

const avisar = (titulo, texto) => abrirAviso(titulo, texto, '<button class="botao" data-acao="aviso-nao">Ok</button>');

const confirmar = (titulo, texto, sim, perigo = false, nao = 'Cancelar') => abrirAviso(titulo, texto, `
  <button class="botao vazado" data-acao="aviso-nao">${esc(nao)}</button>
  <button class="botao${perigo ? ' perigo' : ''}" data-acao="aviso-sim">${esc(sim)}</button>`);

function fecharAviso(resposta) {
  const responder = responderAviso;
  responderAviso = null;
  $('#aviso').hidden = true;
  $('#aviso').innerHTML = '';
  responder?.(resposta);
}

// ---------- Desenho das telas ----------
function render() {
  // Os dados podem ter mudado (nuvem ou backup): o treino em curso só vale se ainda existir.
  if (!estado.treinos.some(t => t.id === ui.treino)) ui.treino = 'A';
  if (andamento) andamento = L.normalizarAndamento(andamento, estado);
  if (!andamento) ui.treinando = false;
  manterTelaLigada(ui.treinando);
  const inicio = telaInicial();
  if (inicio) ui.aba = 'dados';
  $('#abas').hidden = inicio;
  document.body.dataset.tela = ui.aba; // escolhe a pose do fundo
  document.querySelectorAll('#abas button').forEach(b => {
    const ativa = b.dataset.aba === ui.aba;
    b.classList.toggle('ativa', ativa);
    if (ativa) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  let html;
  if (inicio) html = telaBoasVindas();
  else if (ui.aba === 'treinos') html = ui.treinando ? telaTreinando() : telaTreinos();
  else if (ui.aba === 'calendario') html = telaCalendario();
  else if (ui.aba === 'avaliacoes') html = ui.avaliacao ? telaAvaliacao() : telaAvaliacoes();
  else html = telaDados();
  $('#conteudo').innerHTML = html;
  desenharDescanso();
}

function trocarAba(aba) {
  if (!ABAS.includes(aba)) return;
  ui.aba = aba;
  ui.avaliacao = null;
  history.replaceState(null, '', '#' + aba);
  render();
  window.scrollTo(0, 0);
}

// --- Treinos ---
const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const tituloTreino = t => (t.foco ? esc(t.foco) : `Treino ${t.id}`);
const acharExercicio = (treino, id) => estado.treinos.find(t => t.id === treino)?.exercicios.find(x => x.id === id);

function telaTreinos() {
  const t = L.acharTreino(estado, ui.treino);
  const ids = estado.treinos.map(x => x.id);
  const ultimo = L.ultimoDia(estado, t.id);
  const itens = t.exercicios.map(ex => {
    const series = esc(L.descricaoSeries({ ...ex, carga: '' }));
    return `
    <li class="exercicio">
      <div><h3>${esc(ex.nome)}</h3>${series ? `<p class="suave">${series}</p>` : ''}</div>
      <div class="ex-lado">
        <button class="bt-carga" data-acao="carga" data-id="${ex.id}"><small>Carga</small><b class="condensado">${esc(ex.carga) || '—'}</b></button>
        <button class="simbolo" data-acao="menu-exercicio" data-id="${ex.id}" aria-label="Opções de ${esc(ex.nome)}">⋮</button>
      </div>
      ${ex.obs ? `<p class="ex-obs">${esc(ex.obs)}</p>` : ''}
    </li>`;
  }).join('');
  const numeros = `${contar(t.exercicios.length, 'exercício', 'exercícios')}, ${
    contar(t.exercicios.reduce((n, ex) => n + L.totalSeries(ex), 0), 'série', 'séries')}.`;

  return `
    <div class="letras condensado">
      ${ids.map(id => `<button class="t${id}${id === ui.treino ? ' ativo' : ''}" data-acao="escolher-treino" data-id="${id}" aria-label="Treino ${id}" aria-pressed="${id === ui.treino}">${id}</button>`).join('')}
      ${ids.length < L.TREINOS_IDS.length ? '<button data-acao="novo-treino" aria-label="Criar mais um treino">+</button>' : ''}
    </div>
    <div class="linha"><h1>${tituloTreino(t)}</h1><button class="mini" data-acao="editar-treino">Editar</button></div>
    ${itens ? `<p class="suave">${numeros}${ultimo ? ` Último treino ${t.id}: ${L.dataBR(ultimo).slice(0, 5)}` : ''}</p>` : ''}
    ${andamento
      ? `<button class="botao" data-acao="continuar-treino">Continuar treino ${andamento.treino}</button>`
      : itens ? `<button class="botao" data-acao="iniciar-treino">Iniciar treino ${t.id}</button>` : ''}
    ${itens
      ? `<ol class="lista">${itens}</ol>`
      : `<p class="vazio">Nenhum exercício no treino ${t.id}.<br>Toque em “Adicionar exercício”.</p>`}
    <button class="botao vazado" data-acao="novo-exercicio">Adicionar exercício</button>`;
}

function formTreino() {
  const t = L.acharTreino(estado, ui.treino);
  abrirModal(`
    ${cabecalho(`Editar treino ${t.id}`)}
    <form id="form-treino">
      <p class="erro" role="alert"></p>
      <label>Foco do treino<input name="foco" value="${esc(t.foco)}" placeholder="Ex.: Peito, ombro e tríceps" maxlength="80" autocomplete="off"></label>
      <button type="submit" class="botao">Salvar</button>
      ${L.TREINOS_FIXOS.includes(t.id) ? '' : `<button type="button" class="botao perigo" data-acao="excluir-treino">Excluir treino ${t.id}</button>`}
    </form>`);
  aoSalvar('#form-treino', d => L.definirFoco(estado, t.id, d.foco));
}

// Formulário simples: grava, fecha e redesenha; se a regra recusar, mostra o erro na janela.
function aoSalvar(seletor, gravar) {
  const form = $(seletor);
  form.addEventListener('submit', e => {
    e.preventDefault();
    try {
      gravar(Object.fromEntries(new FormData(form)));
    } catch (err) {
      mostrarErro(form, err.message);
      return;
    }
    salvar();
    fecharModal();
    render();
  });
}

function menuExercicio(id) {
  const lista = L.acharTreino(estado, ui.treino).exercicios;
  const i = lista.findIndex(x => x.id === id);
  if (i < 0) return;
  abrirModal(`
    ${cabecalho(esc(lista[i].nome))}
    <p class="suave">Exercício ${i + 1} de ${lista.length}</p>
    <div class="menu">
      <button data-acao="subir" data-id="${id}" ${i === 0 ? 'disabled' : ''}><b>↑</b>Mover para cima</button>
      <button data-acao="descer" data-id="${id}" ${i === lista.length - 1 ? 'disabled' : ''}><b>↓</b>Mover para baixo</button>
      <button data-acao="editar-exercicio" data-id="${id}"><b>✎\uFE0E</b>Editar exercício</button>
    </div>`);
}

// --- Modo treino ---
function itemTreinando(ex) {
  const s = andamento.situacao[ex.id];
  const series = L.descricaoSeries({ ...ex, carga: '' });
  if (s === 'feito') {
    return `<li class="exercicio feito">
      <div><h3>${esc(ex.nome)}</h3><p class="suave">${esc([series, ex.carga].filter(Boolean).join(', ')) || 'Concluído'}</p></div>
      <div class="ex-lado"><button class="mini" data-acao="refazer-exercicio" data-id="${ex.id}">Desfazer</button><span class="selo" role="img" aria-label="Concluído">✓</span></div>
    </li>`;
  }
  if (s === 'pulado') {
    return `<li class="exercicio pulado">
      <div><h3>${esc(ex.nome)}</h3><p class="suave">Pulado hoje</p></div>
      <button class="mini" data-acao="refazer-exercicio" data-id="${ex.id}">Fazer agora</button>
    </li>`;
  }
  return `<li class="exercicio">
    <div><h3>${esc(ex.nome)}</h3>${series ? `<p class="suave">${esc(series)}</p>` : ''}</div>
    <button class="concluir condensado" data-acao="concluir-exercicio" data-id="${ex.id}">Concluir</button>
    ${ex.obs ? `<p class="ex-obs">${esc(ex.obs)}</p>` : ''}
    <div class="ex-pe">
      <label class="carga"><small>Carga</small><input data-carga="${ex.id}" value="${esc(ex.carga)}" placeholder="Ex.: 20 kg" autocomplete="off" enterkeyhint="done"></label>
      <button class="mini" data-acao="pular-exercicio" data-id="${ex.id}">Pular</button>
    </div>
  </li>`;
}

function telaTreinando() {
  const t = L.acharTreino(estado, andamento.treino);
  const p = L.progresso(estado, andamento);
  const texto = p.faltam && !p.pulados
    ? `${p.feitos} de ${contar(p.total, 'exercício concluído', 'exercícios concluídos')}`
    : [contar(p.feitos, 'concluído', 'concluídos'), p.pulados && contar(p.pulados, 'pulado', 'pulados'), p.faltam && `${p.faltam} por fazer`].filter(Boolean).join(', ');
  const travado = p.faltam ? `${p.faltam === 1 ? 'Falta' : 'Faltam'} ${contar(p.faltam, 'exercício', 'exercícios')}`
    : p.feitos ? '' : 'Conclua pelo menos 1 exercício';
  return `
    <button class="mini" data-acao="ver-ficha">‹ Ver a ficha</button>
    <h1>Treino ${t.id}</h1>
    <p class="suave" role="status">${texto}</p>
    <div class="trilho" aria-hidden="true">${t.exercicios.map(ex => `<i class="${andamento.situacao[ex.id] ?? ''}"></i>`).join('')}</div>
    <ol class="lista">${t.exercicios.map(itemTreinando).join('')}</ol>
    <button class="botao${travado ? ' travado' : ''}" data-acao="concluir-treino" ${travado ? 'disabled' : ''}>${travado || 'Concluir treino'}</button>
    <button class="mini cancelar" data-acao="cancelar-treino">Cancelar treino</button>`;
}

// Descanso: só começa quando a pessoa toca em "Descansar".
let contagem = { texto: null, acabou: false };
let duracaoDescanso = 0; // segundos, para a barrinha; zerado ao reabrir o app

const descanso = criarDescanso((texto, acabou) => {
  contagem = { texto, acabou: Boolean(acabou) };
  desenharDescanso();
});

function desenharDescanso() {
  const { texto, acabou } = contagem;
  const contando = texto !== null;
  const visivel = contando || (ui.aba === 'treinos' && ui.treinando);
  const barra = $('#descanso');
  barra.hidden = !visivel;
  barra.classList.toggle('acabou', acabou);
  document.body.classList.toggle('com-descanso', visivel);
  $('#descanso [data-acao=descansar]').hidden = contando;
  $('#tempo-descanso').hidden = contando;
  $('#tempo-descanso').value = estado.descanso;
  $('#descanso p').hidden = !contando;
  $('#descanso .gasto').toggleAttribute('hidden', !contando || acabou);
  $('#descanso-rotulo').hidden = acabou;
  $('#descanso-tempo').textContent = texto ?? '';
  $('#descanso [data-acao=mais-descanso]').hidden = !contando || acabou;
  const parar = $('#descanso [data-acao=parar-descanso]');
  parar.hidden = !contando;
  parar.textContent = acabou ? 'Ok' : 'Parar';
  if (contando && andamento?.fim) {
    const falta = Math.max(0, (andamento.fim - Date.now()) / 1000);
    duracaoDescanso ||= Math.max(estado.descanso, falta);
    $('#descanso-barra').setAttribute('width', Math.min(100, falta / duracaoDescanso * 100).toFixed(1));
  }
}

function descansarAte(fim, duracao = 0) {
  if (!andamento) return;
  duracaoDescanso = duracao;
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

function mudarSituacao(id, nova) {
  L.definirSituacao(andamento, id, nova);
  guardarAndamento(andamento);
  render();
}

async function concluirTreino() {
  const { treino, data } = andamento;
  const marcado = estado.registros[data];
  if (marcado && marcado !== treino && !await confirmar(`Trocar para o treino ${treino}?`,
    `O dia ${L.dataBR(data)} já está marcado com o treino ${marcado}.`, 'Trocar')) return;
  if (andamento?.treino !== treino) return;
  L.concluirAndamento(estado, andamento);
  encerrarAndamento();
  salvar();
  render();
  window.scrollTo(0, 0);
  avisar(`Treino ${treino} concluído!`, `Marcado no calendário. Nesta semana: ${R.treinosDaSemana(estado, data)} de ${estado.meta}.`);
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

function janelaCarga(id) {
  const ex = acharExercicio(ui.treino, id);
  if (!ex) return;
  const pontos = ex.historico.map(h => ({ data: h.data, valor: L.numeroDaCarga(h.carga) })).filter(p => p.valor !== null);
  abrirModal(`
    ${cabecalho(esc(ex.nome))}
    <form id="form-carga">
      <p class="erro" role="alert"></p>
      <label>Carga atual<input class="grande condensado" name="carga" value="${esc(ex.carga)}" placeholder="Ex.: 20 kg" autocomplete="off" enterkeyhint="done"></label>
      <button type="submit" class="botao">Salvar carga</button>
    </form>
    <div class="historico">
      <h3>Últimos treinos</h3>
      ${pontos.length > 1 ? cartaoGrafico(pontos, { rotulo: 'Carga', unidade: '' }) : ''}
      ${[...ex.historico].reverse().map(h => `<p><span>${L.dataBR(h.data)}</span>${h.pulado ? '<span class="suave">pulado</span>' : `<strong>${esc(h.carga)}</strong>`}</p>`).join('')
        || '<p class="suave">As cargas aparecem aqui quando você concluir um treino.</p>'}
    </div>`);
  const treino = ui.treino;
  aoSalvar('#form-carga', d => L.definirCarga(estado, treino, id, d.carga));
}

function formExercicio(ex) {
  const treino = ui.treino;
  abrirModal(`
    ${cabecalho(ex ? 'Editar exercício' : `Novo exercício no treino ${treino}`)}
    <form id="form-ex">
      <p class="erro" role="alert"></p>
      <label>Exercício<input name="nome" value="${esc(ex?.nome)}" placeholder="Ex.: Supino reto" autocomplete="off"></label>
      <div class="duas">
        <label>Séries<input name="series" inputmode="numeric" value="${esc(ex?.series)}" placeholder="4" autocomplete="off"></label>
        <label>Repetições<input name="repeticoes" value="${esc(ex?.repeticoes)}" placeholder="10 ou 8-12" autocomplete="off"></label>
      </div>
      <label>Carga (opcional)<input name="carga" value="${esc(ex?.carga)}" placeholder="Ex.: 20 kg" autocomplete="off"></label>
      <label>Observação<textarea name="obs" rows="3" placeholder="Ex.: descer devagar, banco na posição 3">${esc(ex?.obs)}</textarea></label>
      <button type="submit" class="botao">Salvar</button>
      ${ex ? `<button type="button" class="botao perigo" data-acao="excluir-exercicio" data-id="${ex.id}">Excluir exercício</button>` : ''}
    </form>`);
  aoSalvar('#form-ex', d => (ex ? L.editarExercicio(estado, treino, ex.id, d) : L.adicionarExercicio(estado, treino, d)));
}

// --- Calendário ---
const blocoResumo = (r, pe = '') => `<section class="resumo" role="status">
  <h2>${esc(r.frase)}</h2>
  ${r.detalhes.length ? `<p>${esc(r.detalhes.join(' '))}</p>` : ''}
  ${pe}
</section>`;

function resumoDoCalendario(hojeISO) {
  const r = R.resumoDoMes(estado, ui.ano, ui.mes, hojeISO);
  if (!r) return '';
  if (!r.semana) return blocoResumo(r);
  const { feitos, meta } = r.semana;
  const tracos = Array.from({ length: meta }, (_, i) => `<i class="${i < feitos ? 'feito' : ''}"></i>`).join('');
  return blocoResumo(r, `<div class="linha">
    <p class="na-semana">Esta semana <span aria-hidden="true">${tracos}</span> ${feitos} de ${meta}</p>
    <button class="mini" data-acao="meta">Meta: ${meta}</button>
  </div>`);
}

function telaCalendario() {
  const hojeISO = L.dataISO(new Date());
  const { total, ...porTreino } = L.resumoMes(estado, ui.ano, ui.mes);
  const maior = Math.max(...Object.values(porTreino), 1);
  const celulas = L.gradeDoMes(ui.ano, ui.mes).map(c => {
    if (!c) return '<span></span>';
    const t = estado.registros[c.data];
    const classes = ['dia', c.data === hojeISO ? 'hoje' : '', t ? `feito t${t}` : ''].join(' ').trim();
    return `<button class="${classes}" data-acao="dia" data-data="${c.data}"><span>${c.dia}</span>${t ? `<b>${t}</b>` : ''}</button>`;
  }).join('');
  const barras = Object.keys(porTreino).sort().map(id => `<p class="t${id}"><b>${id}</b>
    <svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><rect width="${Math.round(porTreino[id] / maior * 100)}" height="1"/></svg>
    <strong>${porTreino[id]}</strong></p>`).join('');

  return `
    <div class="linha">
      <button class="simbolo" data-acao="mes" data-delta="-1" aria-label="Mês anterior">‹</button>
      <h1>${L.MESES[ui.mes - 1]} ${ui.ano}</h1>
      <button class="simbolo" data-acao="mes" data-delta="1" aria-label="Próximo mês">›</button>
    </div>
    <div class="grade">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<small>${d}</small>`).join('')}${celulas}</div>
    ${resumoDoCalendario(hojeISO)}
    <div class="totais">
      <p><strong class="condensado">${total}</strong>treino${total === 1 ? '' : 's'} no mês</p>
      <div class="barras">${barras}</div>
    </div>`;
}

function formMeta() {
  abrirModal(`
    ${cabecalho('Sua meta semanal')}
    <p class="suave">Quantos treinos, no mínimo, você quer fazer por semana? Dá para mudar quando quiser.</p>
    <form id="form-meta">
      <p class="erro" role="alert"></p>
      <div class="metas condensado">${L.METAS.map(n =>
        `<label><input type="radio" name="meta" value="${n}"${n === estado.meta ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
      <button type="submit" class="botao">Salvar meta</button>
    </form>`);
  aoSalvar('#form-meta', d => L.definirMeta(estado, d.meta));
}

function escolherTreinoDoDia(data) {
  const atual = estado.registros[data];
  abrirModal(`
    ${cabecalho(`Treino de ${L.dataBR(data)}`)}
    <div class="menu">${estado.treinos.map(t => `<button class="t${t.id}${atual === t.id ? ' marcado' : ''}" data-acao="marcar" data-data="${data}" data-id="${t.id}">
      <b class="letra">${t.id}</b>${tituloTreino(t)}</button>`).join('')}</div>
    ${atual ? `<button class="botao perigo" data-acao="marcar" data-data="${data}" data-id="">Desmarcar o dia</button>` : ''}`);
}

// --- Avaliações ---
function telaAvaliacoes() {
  const lista = L.avaliacoesOrdenadas(estado);
  const itens = lista.map(av => {
    const { percGordura } = L.calcularComposicao(av);
    const partes = [av.peso != null && fmt(av.peso, 'kg'), percGordura != null && `${fmt(percGordura, '%')} de gordura`].filter(Boolean);
    return `<li><button class="avaliacao" data-acao="abrir-avaliacao" data-id="${av.id}">
      <span><h3>${L.dataBR(av.data)}</h3><small>${partes.join(', ') || 'Só medidas'}</small></span>
    </button></li>`;
  }).join('');
  return `
    <h1>Avaliações</h1>
    ${lista.length ? ultimaAvaliacao(lista[0], lista[1]) : '<p class="vazio">Nenhuma avaliação registrada.</p>'}
    <button class="botao" data-acao="nova-avaliacao">Nova avaliação</button>
    ${blocoEvolucao()}
    ${itens ? `<ul class="lista">${itens}</ul>` : ''}`;
}

function ultimaAvaliacao(av, anterior) {
  const linhas = L.linhasComparacao(av, anterior);
  const numero = (chave, rotulo) => {
    const l = linhas.find(x => x.chave === chave);
    const unidade = l.unidade === 'kg' ? ' kg' : '';
    return `<div>${rotulo}<strong class="condensado">${fmt(l.atual, l.unidade)}</strong>${l.diferenca == null ? '' : `<small>${fmtDif(l.diferenca)}${unidade}</small>`}</div>`;
  };
  const r = R.resumoAvaliacao(av, anterior);
  return `
    <p class="suave">Última: ${L.dataBR(av.data)}${anterior ? `, comparada com ${L.dataBR(anterior.data)}` : ''}</p>
    <div class="medidas">${numero('peso', 'Peso')}${numero('percGordura', 'Gordura')}${numero('massaMagra', 'Massa magra')}</div>
    ${blocoResumo({ ...r, detalhes: r.detalhes.slice(0, 1) })}`;
}

function blocoEvolucao() {
  const medidas = L.medidasComEvolucao(estado);
  if (!medidas.length) return '';
  const medida = medidas.find(m => m.chave === ui.medida) ?? medidas[0];
  return `<section class="evolucao">
    <div class="linha"><h2>Evolução</h2>
      <select id="medida" aria-label="Medida">${medidas.map(m => `<option value="${m.chave}"${m === medida ? ' selected' : ''}>${m.rotulo}</option>`).join('')}</select>
    </div>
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
      html += `<h3 class="grupo">${secao}</h3><table class="comparacao"><thead><tr><th></th><th>Atual</th>${ant ? '<th>Anterior</th><th>Dif.</th>' : ''}</tr></thead><tbody>`;
    }
    html += `<tr><td>${l.rotulo}</td><td>${fmt(l.atual, l.unidade)}</td>${
      ant ? `<td>${fmt(l.anterior, l.unidade)}</td><td>${fmtDif(l.diferenca)}</td>` : ''}</tr>`;
  }
  html += '</tbody></table>';
  const resumo = R.resumoAvaliacao(av, ant);

  return `
    <button class="mini" data-acao="voltar">‹ Avaliações</button>
    <h1>${L.dataBR(av.data)}</h1>
    <p class="suave">${ant ? `Comparando com a de ${L.dataBR(ant.data)}.` : 'Primeira avaliação: ainda não há com o que comparar.'}</p>
    ${blocoResumo(resumo, `${resumo.conselho ? `<p>${esc(resumo.conselho)}</p>` : ''}
      ${ant ? '<p class="suave">É uma estimativa pelos números digitados. Converse com o seu professor sobre o resultado.</p>' : ''}`)}
    ${html}
    ${av.obs ? `<h3 class="grupo">Observações</h3><p class="obs">${esc(av.obs)}</p>` : ''}
    <div class="botoes">
      <button class="botao perigo" data-acao="excluir-avaliacao" data-id="${av.id}">Excluir</button>
      <button class="botao" data-acao="editar-avaliacao" data-id="${av.id}">Editar</button>
    </div>`;
}

function formAvaliacao(av) {
  const campo = c => `<label>${c.rotulo} <small>${c.unidade}</small>
    <input name="${c.chave}" inputmode="decimal" autocomplete="off" value="${esc(L.paraCampo(av?.[c.chave]))}"></label>`;

  abrirModal(`
    ${cabecalho(`${av ? 'Editar' : 'Nova'} avaliação`)}
    <form id="form-av" novalidate>
      <p class="erro" role="alert"></p>
      <label>Data<input type="date" name="data" value="${esc(av?.data ?? L.dataISO(new Date()))}"></label>
      <h3 class="grupo">Composição corporal</h3>
      <div class="duas">${L.CAMPOS_BASICOS.map(campo).join('')}</div>
      <h3 class="grupo">Dobras cutâneas</h3>
      <div class="duas">${L.DOBRAS.map(campo).join('')}</div>
      <div class="calculados">
        <div><span>Soma das dobras</span><strong class="condensado" id="c-soma">—</strong></div>
        <div><span>Peso gordo</span><strong class="condensado" id="c-pg">—</strong></div>
        <div><span>Massa magra</span><strong class="condensado" id="c-mm">—</strong></div>
      </div>
      <label>% de gordura<input name="percGordura" id="c-perc" inputmode="decimal" autocomplete="off" value="${esc(L.paraCampo(av?.percGordura))}"></label>
      <p class="suave">Calculado pelo protocolo de Faulkner (4 dobras). Se a avaliação da academia trouxer outro valor, digite por cima.</p>
      <h3 class="grupo">Perimetria</h3>
      <div class="duas">${L.CAMPOS_PERIMETRIA.map(campo).join('')}</div>
      <label>Observações<textarea name="obs" rows="3">${esc(av?.obs)}</textarea></label>
      <div class="botoes">
        <button type="button" class="botao vazado" data-acao="fechar-modal">Cancelar</button>
        <button type="submit" class="botao">Salvar</button>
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
      mostrarErro(form, `Valor inválido em "${errado.rotulo}". Use só números (ex.: 12,5).`);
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
      mostrarErro(form, err.message);
    }
  });
}

// --- Tela inicial: só entra quem tem conta ---
// Sem internet, quem já entrou continua usando: a sessão só sai do aparelho se a pessoa sair ou a nuvem recusar.
// Nunca interrompe um treino em andamento: a tela aparece quando ele terminar.
function telaInicial() {
  return Boolean(cliente) && !cliente.sessao() && !andamento;
}

const rodape = `<p class="rodape">Old Academy, versão ${L.VERSAO_APP}<br>Criado por Marcos Vinícius Baeta de Mello</p>`;

function telaBoasVindas() {
  const { usuario } = sinc.estado(); // dono dos dados deste aparelho, se o acesso dele terminou
  const temDados = L.temConteudo(estado);
  return `
    <h1>${usuario ? 'Entre de novo' : 'Bem-vindo ao Old Academy'}</h1>
    <p>${usuario ? 'Seu acesso expirou. Os dados continuam neste aparelho e voltam a sincronizar quando você entrar.'
      : 'Entre com o seu e-mail e a sua senha. Os treinos ficam guardados na nuvem, criptografados.'}</p>
    <button class="botao" data-acao="entrar">Entrar</button>
    ${usuario ? '' : `<button class="botao vazado" data-acao="primeiro-acesso">Primeiro acesso</button>
    <p class="suave nota">O app é só para pessoas cadastradas. No primeiro acesso, use a senha provisória enviada pelo criador do app.</p>`}
    ${temDados ? `<section class="secao">
      <h2>Dados neste aparelho</h2>
      <p>${usuario ? '' : 'Os treinos que você já registrou estão guardados aqui e vão para a sua conta quando você entrar. '}Hoje: ${L.resumoDados(estado)}.</p>
      <button class="botao vazado" data-acao="exportar">Exportar backup</button>
      <p class="suave">O arquivo sai sem criptografia.</p>
    </section>` : ''}
    <section class="secao"><button class="botao vazado" data-acao="instalar">Instalar no celular</button></section>
    ${usuario ? '<section class="secao"><button class="botao perigo" data-acao="sair">Sair e apagar deste aparelho</button></section>' : ''}
    ${rodape}`;
}

const PASSOS = {
  ios: { nome: 'iPhone (iOS)', passos: [
    'Abra esta página no <strong>Safari</strong>.',
    'Toque em <strong>Compartilhar</strong> (quadrado com seta para cima). Se não aparecer, toque antes em <strong>•••</strong>.',
    'Role a lista e toque em <strong>Adicionar à Tela de Início</strong>.',
    'Toque em <strong>Adicionar</strong>.',
    'Abra o Old Academy pelo ícone novo e só então entre na conta.'],
  nota: 'No iPhone, o app instalado não aproveita o login feito no Safari. Por isso, instale primeiro.' },
  android: { nome: 'Android', passos: [
    'Abra esta página no <strong>Chrome</strong>.',
    'Toque no menu <strong>⋮</strong>, no canto de cima.',
    'Toque em <strong>Adicionar à tela inicial</strong> ou <strong>Instalar app</strong>.',
    'Confirme em <strong>Instalar</strong>.',
    'Abra o Old Academy pelo ícone novo.'],
  nota: 'Os nomes podem mudar um pouco conforme a versão do Android.' },
};

function janelaInstalar(sistema) {
  const escolhido = PASSOS[sistema];
  abrirModal(`
    ${cabecalho('Instalar no celular')}
    <p class="suave">${escolhido ? `Passo a passo no ${escolhido.nome}:` : 'Qual é o seu celular?'}</p>
    <div class="botoes">${Object.entries(PASSOS).map(([id, p]) =>
      `<button class="botao${id === sistema ? '' : ' vazado'}" data-acao="instalar" data-id="${id}" aria-pressed="${id === sistema}">${p.nome}</button>`).join('')}</div>
    ${escolhido ? `<ol class="passos">${escolhido.passos.map(p => `<li>${p}</li>`).join('')}</ol><p class="suave">${escolhido.nota}</p>` : ''}`);
}

// --- Conta e backup ---
function telaDados() {
  const temDono = cliente && (cliente.sessao() || sinc.estado().usuario);
  return `
    ${blocoConta()}
    <section class="secao">
      <h2>Backup em arquivo</h2>
      <p>${cliente?.sessao()
        ? 'Uma cópia extra, também criptografada. Para abrir, use a sua senha ou o código de recuperação.'
        : 'Os dados estão <strong>só neste aparelho</strong>, e o arquivo sai sem criptografia. Entre na conta para proteger os dois.'}</p>
      <p class="suave">Hoje: ${L.resumoDados(estado)}.</p>
      <div class="botoes">
        <button class="botao vazado" data-acao="exportar">Exportar</button>
        <label class="botao vazado">Importar<input type="file" id="importar" accept="application/json,.json" hidden></label>
      </div>
    </section>
    <section class="secao"><button class="botao vazado" data-acao="instalar">Instalar no celular</button></section>
    ${temDono ? '<section class="secao"><button class="botao perigo" data-acao="sair">Sair e apagar deste aparelho</button></section>' : ''}
    ${rodape}`;
}

function blocoConta() {
  if (!cliente) return '<h1>Conta</h1>';
  const sessao = cliente.sessao();
  const { usuario, pendente } = sinc.estado();
  if (!sessao || situacao.tipo === 'login') {
    return `
      <h1>${usuario ? 'Entre de novo' : 'Guarde seus treinos na nuvem'}</h1>
      <p>${usuario ? 'Seu acesso expirou. Os dados continuam neste aparelho e voltam a sincronizar quando você entrar.'
        : 'Trocou de celular? É só entrar na conta. Os dados são criptografados aqui, e só você consegue abrir.'}</p>
      <button class="botao" data-acao="entrar">Entrar</button>
      ${usuario ? '' : '<button class="botao vazado" data-acao="primeiro-acesso">Primeiro acesso</button>'}`;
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
    <h1>Conta</h1>
    <p class="email">${esc(sessao.email)}</p>
    <p id="situacao" class="sinal ${esc(tipo)}" role="status">${esc(texto)}</p>
    <button class="botao" data-acao="sincronizar">Sincronizar agora</button>
    <div class="botoes">
      <button class="botao vazado" data-acao="trocar-senha">Trocar senha</button>
      <button class="botao vazado" data-acao="novo-codigo">Novo código</button>
    </div>`;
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
      avisar('Não foi possível criar o backup criptografado', err.message);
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
    ${cabecalho('Backup pronto')}
    <p class="suave">Escolha onde guardar o arquivo.</p>
    <button class="botao" id="guardar-backup">Guardar arquivo</button>`);
  $('#guardar-backup').addEventListener('click', () => { fecharModal(); entregarArquivo(arquivo, true); });
}

async function importar(input) {
  const arquivo = input.files[0];
  input.value = '';
  if (!arquivo) return;
  try {
    const lido = JSON.parse(await arquivo.text());
    if (lido?.cifrado) formAbrirBackup(lido);
    else usarBackup(L.normalizarEstado(lido));
  } catch (err) {
    avisar('Não foi possível ler o arquivo', err.message);
  }
}

// novo = dados já conferidos por normalizarEstado
async function usarBackup(novo) {
  if (!await confirmar('Importar este backup?', `Ele tem ${L.resumoDados(novo)}. Os dados atuais serão substituídos.`, 'Importar')) return;
  estado = novo;
  ui.avaliacao = null;
  salvar();
  render();
  avisar('Backup importado', 'Os seus dados já estão no app.');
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
      const novo = L.normalizarEstado(await C.decifrar(await C.importarMestra(mestra), b.cifrado, b.usuario));
      fecharModal();
      usarBackup(novo); // sem await: o formulário já terminou, e a confirmação espera a pessoa
    },
  });
}

// ---------- Eventos ----------
document.addEventListener('click', async e => {
  if (e.target.id === 'aviso') {
    fecharAviso(false);
    return;
  }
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
    case 'editar-treino': formTreino(); break;
    case 'excluir-treino': {
      const treino = ui.treino;
      if (await confirmar(`Excluir o treino ${treino}?`, 'Os exercícios dele serão apagados. Os dias já marcados continuam no calendário.', 'Excluir', true)
        && estado.treinos.some(t => t.id === treino)) {
        if (andamento?.treino === treino) encerrarAndamento();
        L.removerTreino(estado, treino);
        salvar(); fecharModal(); render(); window.scrollTo(0, 0);
      }
      break;
    }
    case 'iniciar-treino':
      guardarAndamento(L.iniciarAndamento(ui.treino, L.dataISO(new Date())));
      ui.treinando = true; prepararSom(); render(); window.scrollTo(0, 0);
      break;
    case 'continuar-treino':
      ui.treino = andamento.treino; ui.treinando = true; prepararSom(); render(); window.scrollTo(0, 0);
      break;
    case 'ver-ficha': ui.treinando = false; render(); window.scrollTo(0, 0); break;
    case 'concluir-exercicio': mudarSituacao(id, 'feito'); break;
    case 'pular-exercicio': mudarSituacao(id, 'pulado'); break;
    case 'refazer-exercicio': mudarSituacao(id, null); break;
    case 'descansar': prepararSom(); descansarAte(Date.now() + estado.descanso * 1000, estado.descanso); break;
    case 'mais-descanso': if (andamento?.fim) descansarAte(andamento.fim + 15000, duracaoDescanso + 15); break;
    case 'parar-descanso': descanso.parar(); descansarAte(null); break;
    case 'concluir-treino': concluirTreino(); break;
    case 'cancelar-treino':
      if (await confirmar('Cancelar este treino?', 'O que você marcou nele será perdido.', 'Cancelar treino', true, 'Voltar')) {
        encerrarAndamento(); render(); window.scrollTo(0, 0);
      }
      break;
    case 'carga': janelaCarga(id); break;
    case 'menu-exercicio': menuExercicio(id); break;
    case 'novo-exercicio': formExercicio(null); break;
    case 'editar-exercicio': formExercicio(acharExercicio(ui.treino, id)); break;
    case 'excluir-exercicio': {
      const treino = ui.treino;
      if (await confirmar('Excluir este exercício?', 'O histórico de cargas dele também será apagado.', 'Excluir', true) && acharExercicio(treino, id)) {
        L.removerExercicio(estado, treino, id);
        salvar(); fecharModal(); render();
      }
      break;
    }
    case 'subir':
    case 'descer':
      if (!acharExercicio(ui.treino, id)) break;
      L.moverExercicio(estado, ui.treino, id, acao === 'subir' ? -1 : 1);
      salvar(); render(); menuExercicio(id); // continua aberto, para subir ou descer várias posições
      break;
    case 'meta': formMeta(); break;
    case 'mes': Object.assign(ui, L.mudarMes(ui.ano, ui.mes, Number(delta))); render(); break;
    case 'dia': escolherTreinoDoDia(data); break;
    case 'marcar': L.marcarDia(estado, data, id || null); salvar(); fecharModal(); render(); break;
    case 'nova-avaliacao': formAvaliacao(null); break;
    case 'abrir-avaliacao': ui.avaliacao = id; render(); window.scrollTo(0, 0); break;
    case 'voltar': ui.avaliacao = null; render(); break;
    case 'editar-avaliacao': formAvaliacao(estado.avaliacoes.find(a => a.id === id)); break;
    case 'excluir-avaliacao':
      if (await confirmar('Excluir esta avaliação?', 'Não dá para desfazer.', 'Excluir', true)) {
        L.removerAvaliacao(estado, id);
        ui.avaliacao = null;
        salvar(); render();
      }
      break;
    case 'exportar': exportar(); break;
    case 'instalar': janelaInstalar(id); break;
    case 'entrar': formEntrar(); break;
    case 'primeiro-acesso': formPrimeiroAcesso(); break;
    case 'trocar-senha': formTrocarSenha(); break;
    case 'novo-codigo': formNovoCodigo(); break;
    case 'copiar-codigo': navigator.clipboard.writeText(id).then(() => { alvo.textContent = 'Copiado'; }, () => {}); break;
    case 'codigo-guardado':
      if (await confirmar('Guardou mesmo?', 'O código não será mostrado de novo.', 'Já guardei')) fecharModal();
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
    case 'aviso-sim': fecharAviso(true); break;
    case 'aviso-nao': fecharAviso(false); break;
    case 'fechar-modal': if (!ocupado) fecharModal(); break;
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'importar') importar(e.target);
  if (e.target.id === 'medida') { ui.medida = e.target.value; render(); }
  if (e.target.id === 'tempo-descanso') { L.definirDescanso(estado, e.target.value); salvar(); }
  const { carga } = e.target.dataset; // campo de carga do modo treino
  if (carga && andamento && acharExercicio(andamento.treino, carga)) {
    L.definirCarga(estado, andamento.treino, carga, e.target.value);
    salvar();
  }
});

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#aviso').hidden) fecharAviso(false);
  else if (!$('#modal').hidden && !$('#modal').dataset.fixo && !ocupado) fecharModal();
});

// Com mouse, passar por cima já mostra o valor do ponto.
document.addEventListener('pointerover', e => {
  const ponto = e.pointerType === 'mouse' && e.target.closest('[data-ponto]');
  if (ponto) escolherPonto(ponto);
});

// ---------- Início ----------
localStorage.removeItem('meu-treino-offline'); // até a 2.0.0 dava para usar sem conta
const abaInicial = location.hash.slice(1);
if (ABAS.includes(abaInicial)) ui.aba = abaInicial;
$('#tempo-descanso').innerHTML = L.DESCANSOS.map(s =>
  `<option value="${s}">${s % 60 ? `${s} s` : `${s / 60} min`}</option>`).join('');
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
