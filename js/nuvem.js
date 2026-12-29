// Login e sincronização com o Supabase (sem nada de tela e sem bibliotecas).
// Testado em testes/teste_nuvem.mjs com um servidor simulado.

const CHAVE_SESSAO = 'meu-treino-sessao';
const CHAVE_SYNC = 'meu-treino-sync';
const ESPERA_MS = 15000;
const DEVOLVER = { Prefer: 'return=representation' };

// tipo: 'rede' (sem conexão ou servidor fora) | 'login' (entrar de novo) | 'credencial' | 'outro'
export class ErroNuvem extends Error {
  constructor(tipo, mensagem) {
    super(mensagem);
    this.tipo = tipo;
  }
}

function lerJSON(armazem, chave) {
  try {
    return JSON.parse(armazem.getItem(chave));
  } catch {
    return null;
  }
}

// ---------- Conversa com o Supabase ----------
export function criarCliente({ url, chave, armazem, buscar = (...a) => fetch(...a), agora = () => Date.now() }) {
  let renovacao = null;
  const sessao = () => lerJSON(armazem, CHAVE_SESSAO);

  async function pedir(caminho, { metodo = 'GET', corpo, token, extra } = {}) {
    const headers = { apikey: chave, ...extra };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';
    let resp;
    try {
      resp = await buscar(url + caminho, {
        method: metodo,
        headers,
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(ESPERA_MS),
      });
    } catch {
      throw new ErroNuvem('rede', 'Sem conexão com a nuvem.');
    }
    if (resp.status >= 500) throw new ErroNuvem('rede', 'A nuvem está fora do ar no momento.');
    if (resp.status === 429) throw new ErroNuvem('rede', 'Muitas tentativas. Espere alguns minutos.');
    let json = null;
    try {
      json = await resp.json();
    } catch { /* resposta vazia */ }
    return { ok: resp.ok, status: resp.status, json };
  }

  function guardarSessao(j) {
    if (!j?.access_token || !j.refresh_token || !j.user?.id) throw new ErroNuvem('outro', 'Resposta inesperada da nuvem.');
    const s = {
      token: j.access_token,
      renovar: j.refresh_token,
      expira: agora() + (j.expires_in ?? 3600) * 1000,
      usuario: j.user.id,
      email: j.user.email ?? '',
    };
    armazem.setItem(CHAVE_SESSAO, JSON.stringify(s));
    return s;
  }

  async function renovar() {
    const s = sessao();
    if (!s) throw new ErroNuvem('login', 'Entre na sua conta.');
    const r = await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: s.renovar } });
    const atual = sessao();
    // Saiu da conta (ou outra aba renovou) enquanto esperava: não ressuscita a sessão antiga.
    if (!atual) throw new ErroNuvem('login', 'Entre na sua conta.');
    if (atual.renovar !== s.renovar) return atual;
    if (!r.ok) {
      armazem.removeItem(CHAVE_SESSAO);
      throw new ErroNuvem('login', 'Seu acesso expirou. Entre de novo.');
    }
    return guardarSessao(r.json);
  }

  async function sessaoValida(forcar = false) {
    const s = sessao();
    if (!s) throw new ErroNuvem('login', 'Entre na sua conta.');
    if (!forcar && s.expira - agora() > 60000) return s;
    renovacao ??= renovar().finally(() => { renovacao = null; });
    return renovacao;
  }

  async function pedirLogado(caminho, opcoes) {
    let s = await sessaoValida();
    let r = await pedir(caminho, { ...opcoes, token: s.token });
    if (r.status === 401) {
      s = await sessaoValida(true);
      r = await pedir(caminho, { ...opcoes, token: s.token });
      if (r.status === 401) throw new ErroNuvem('login', 'Seu acesso expirou. Entre de novo.');
    }
    return r;
  }

  const erroGravar = r => new ErroNuvem('outro', `A nuvem recusou os dados (código ${r.status}).`);

  return {
    sessao,

    async entrar(email, senha) {
      const r = await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email: email.trim(), password: senha } });
      if (!r.ok) throw new ErroNuvem('credencial', 'E-mail ou senha incorretos.');
      return guardarSessao(r.json);
    },

    // Apaga a sessão daqui mesmo sem internet; avisa o servidor se der.
    async sair() {
      const s = sessao();
      armazem.removeItem(CHAVE_SESSAO);
      if (s) await pedir('/auth/v1/logout?scope=local', { metodo: 'POST', token: s.token }).catch(() => {});
    },

    // Devolve { dados, revisao } ou null se ainda não há nada na nuvem.
    async ler() {
      const r = await pedirLogado('/rest/v1/estados?select=dados,revisao');
      if (!r.ok || !Array.isArray(r.json)) throw new ErroNuvem('outro', `Não foi possível ler a nuvem (código ${r.status}).`);
      return r.json[0] ?? null;
    },

    // Só grava se a nuvem ainda estiver na revisão informada.
    // Devolve a revisão nova, ou null se outro aparelho gravou antes.
    async gravar(dados, revisao) {
      const r = await pedirLogado(`/rest/v1/estados?revisao=eq.${Number(revisao)}&select=revisao`,
        { metodo: 'PATCH', corpo: { dados }, extra: DEVOLVER });
      if (!r.ok) throw erroGravar(r);
      return r.json[0]?.revisao ?? null;
    },

    // Primeira gravação da conta. Devolve false se a linha já existir.
    async criar(dados, chaves) {
      const r = await pedirLogado('/rest/v1/estados?select=revisao', { metodo: 'POST', corpo: { dados, chaves }, extra: DEVOLVER });
      if (r.status === 409) return false;
      if (!r.ok) throw erroGravar(r);
      return true;
    },

    // Chave-mestra trancada (ver cripto.js), ou null se a conta ainda não foi preparada.
    async lerChaves() {
      const r = await pedirLogado('/rest/v1/estados?select=chaves');
      if (!r.ok || !Array.isArray(r.json)) throw new ErroNuvem('outro', `Não foi possível ler a nuvem (código ${r.status}).`);
      return r.json[0]?.chaves ?? null;
    },

    async gravarChaves(chaves) {
      const r = await pedirLogado('/rest/v1/estados?revisao=gte.0&select=revisao', { metodo: 'PATCH', corpo: { chaves }, extra: DEVOLVER });
      if (!r.ok) throw erroGravar(r);
      if (!r.json.length) throw new ErroNuvem('outro', 'A conta não tem dados na nuvem.');
    },

    async trocarSenha(nova, atual) {
      const r = await pedirLogado('/auth/v1/user', { metodo: 'PUT', corpo: { password: nova, current_password: atual } });
      if (!r.ok) throw new ErroNuvem('outro', `A nuvem não aceitou a troca de senha (código ${r.status}).`);
    },

    // Apaga o login e os dados no servidor (supabase/4-excluir-conta.sql). Só funciona logo depois de entrar com a senha.
    async excluirConta() {
      const r = await pedirLogado('/rest/v1/rpc/excluir_minha_conta', { metodo: 'POST', corpo: {} });
      if (r.status === 404) throw new ErroNuvem('outro', 'A exclusão ainda não está disponível. Fale com quem criou a sua conta.');
      if (!r.ok) throw new ErroNuvem('outro', `A nuvem não excluiu a conta (código ${r.status}). Nada foi apagado.`);
    },
  };
}

// ---------- Sincronização ----------
// O aparelho é a cópia de trabalho; a nuvem recebe as mudanças quando há internet.
//   lerLocal()        -> estado atual do aparelho
//   cifrar / decifrar -> embaralha antes de enviar e abre o que chega (conta.js)
//   aplicar(dados)    -> troca o estado do aparelho pelo da nuvem
//   validar(dados)    -> limpa/confere os dados da nuvem (lança erro se não servir)
//   temConteudo(d)    -> se há algo cadastrado
//   escolher(l, n)    -> pergunta qual cópia vale: 'aparelho', 'nuvem' ou null (decidir depois)
export function criarSincronizador({ cliente, armazem, cifrar, decifrar, lerLocal, aplicar, validar, temConteudo, escolher, avisar = () => {} }) {
  let emCurso = null;
  let repetir = false;

  // { usuario, revisao, pendente }: de quem são os dados deste aparelho e o que falta enviar.
  const sync = () => lerJSON(armazem, CHAVE_SYNC) ?? { usuario: null, revisao: null, pendente: false };
  const guardar = s => armazem.setItem(CHAVE_SYNC, JSON.stringify(s));
  const foto = () => JSON.stringify(lerLocal());
  const mesmaConta = usuario => cliente.sessao()?.usuario === usuario;

  async function enviar(usuario, revisao) {
    const texto = foto();
    const nova = await cliente.gravar(await cifrar(JSON.parse(texto), usuario), revisao);
    if (!mesmaConta(usuario)) return;
    if (nova == null) { repetir = true; return; }
    const mudou = foto() !== texto;
    guardar({ usuario, revisao: nova, pendente: mudou });
    if (mudou) repetir = true;
  }

  function baixar(usuario, remoto, dados) {
    aplicar(dados);
    guardar({ usuario, revisao: remoto.revisao, pendente: false });
  }

  async function passo() {
    const usuario = cliente.sessao()?.usuario;
    if (!usuario) throw new ErroNuvem('login', 'Entre na sua conta.');
    const antes = sync();
    if (antes.usuario && antes.usuario !== usuario) {
      throw new ErroNuvem('outro', 'Este aparelho tem dados de outra conta.');
    }
    const remoto = await cliente.ler();
    if (!mesmaConta(usuario)) return;
    if (!remoto) {
      // A linha foi apagada no painel: o próximo login prepara a conta de novo, com os dados daqui.
      await cliente.sair();
      throw new ErroNuvem('login', 'Sua conta não tem dados na nuvem. Entre de novo para enviar os deste aparelho.');
    }

    const aberto = await decifrar(remoto.dados, usuario);
    if (!mesmaConta(usuario)) return;
    const dados = aberto && validar(aberto); // null = conta recém-criada, ainda sem dados
    const s = sync(); // relê: pode ter mudado enquanto a nuvem respondia
    if (s.usuario === usuario) {
      if (s.revisao === remoto.revisao) return s.pendente ? enviar(usuario, remoto.revisao) : undefined;
      if (!s.pendente && dados) return baixar(usuario, remoto, dados);
    }
    if (!dados || !temConteudo(dados)) return enviar(usuario, remoto.revisao);
    if (s.usuario !== usuario && !temConteudo(lerLocal())) {
      return baixar(usuario, remoto, dados);
    }
    if (foto() === JSON.stringify(dados)) return guardar({ usuario, revisao: remoto.revisao, pendente: false });

    // Os dois lados mudaram: nunca descarta nada sem perguntar.
    const escolha = await escolher(lerLocal(), dados);
    if (!mesmaConta(usuario)) return;
    if (escolha === 'nuvem') return baixar(usuario, remoto, dados);
    if (escolha === 'aparelho') return enviar(usuario, remoto.revisao);
    throw new ErroNuvem('conflito', 'Falta escolher qual cópia dos dados vale.');
  }

  async function rodar() {
    avisar('sincronizando');
    try {
      let voltas = 0;
      do {
        repetir = false;
        await passo();
      } while (repetir && ++voltas < 5);
      avisar(sync().pendente || repetir ? 'pendente' : 'ok');
      return true;
    } catch (e) {
      const erro = e instanceof ErroNuvem ? e : new ErroNuvem('outro', e.message);
      avisar(erro.tipo, erro.message);
      return false;
    }
  }

  return {
    estado: sync,
    marcarAlterado() {
      const s = sync();
      if (s.usuario && !s.pendente) guardar({ ...s, pendente: true });
    },
    sincronizar() {
      emCurso ??= rodar().finally(() => { emCurso = null; });
      return emCurso;
    },
    esquecer() {
      armazem.removeItem(CHAVE_SYNC);
    },
  };
}
