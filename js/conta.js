// Entrar, primeiro acesso, troca de senha e código de recuperação (sem nada de tela).
import * as C from './cripto.js';
import { ErroNuvem } from './nuvem.js';

export const SENHA_MINIMA = 12;

// Guarda a chave-mestra no aparelho (IndexedDB), num formato que não dá para copiar.
export function criarCofre() {
  const usar = (modo, fazer) => new Promise((ok, falha) => {
    const abrir = indexedDB.open('meu-treino', 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore('cofre');
    abrir.onerror = () => falha(abrir.error);
    abrir.onsuccess = () => {
      const t = abrir.result.transaction('cofre', modo);
      const pedido = fazer(t.objectStore('cofre'));
      t.oncomplete = () => { abrir.result.close(); ok(pedido.result ?? null); };
      t.onabort = () => { abrir.result.close(); falha(t.error); };
    };
  });
  return {
    ler: () => usar('readonly', s => s.get('mestra')),
    guardar: v => usar('readwrite', s => s.put(v, 'mestra')),
    apagar: () => usar('readwrite', s => s.delete('mestra')),
  };
}

export function conferirSenhaNova(senha, email, provisoria = '') {
  if (senha.length < SENHA_MINIMA) return `Use pelo menos ${SENHA_MINIMA} caracteres.`;
  if (new Set(senha).size < 6) return 'Senha muito repetitiva. Tente uma frase com algumas palavras.';
  if (senha.toLowerCase().includes(email.trim().toLowerCase().split('@')[0])) return 'A senha não pode conter o seu e-mail.';
  if (senha === provisoria) return 'A senha nova precisa ser diferente da provisória.';
  return null;
}

// conferirDono(usuario): lança erro se o aparelho tiver dados de outra conta.
export function criarConta({ cliente, cofre, conferirDono = () => {} }) {
  const guardarMestra = async (mestra, usuario) => cofre.guardar({ usuario, chave: await C.importarMestra(mestra) });

  // Se algo falhar no meio, não deixa a pessoa "meio logada".
  async function tentar(fazer) {
    try {
      return await fazer();
    } catch (e) {
      await cliente.sair();
      throw e;
    }
  }

  async function criarChaves(derivada, usuario) {
    const mestra = C.sortearMestra();
    const codigo = C.sortearCodigo();
    const chaves = {
      senhas: [await C.trancarComSenha(mestra, derivada, usuario)],
      recuperacao: await C.trancarComCodigo(mestra, codigo, usuario),
    };
    const vazio = await C.cifrar(await C.importarMestra(mestra), null, usuario);
    if (!await cliente.criar(vazio, chaves)) throw new ErroNuvem('outro', 'A conta acabou de ser preparada em outro aparelho. Entre de novo.');
    await guardarMestra(mestra, usuario);
    return { codigo, nova: true };
  }

  // Grava o envelope novo ANTES de trocar a senha: se cair no meio, a senha antiga ainda abre.
  async function trocarEnvelope({ mestra, chaves, derivada, senhaAtual, usuario }) {
    const novo = await C.trancarComSenha(mestra, derivada, usuario);
    await cliente.gravarChaves({ ...chaves, senhas: [novo, ...chaves.senhas] });
    await cliente.trocarSenha(derivada.senhaLogin, senhaAtual);
    await cliente.gravarChaves({ ...chaves, senhas: [novo] });
    await guardarMestra(mestra, usuario);
  }

  async function abrir(email, senha) {
    const derivada = await C.derivarSenha(email, senha);
    const { usuario } = await cliente.entrar(email, derivada.senhaLogin);
    conferirDono(usuario);
    const chaves = await cliente.lerChaves();
    if (!chaves) return { derivada, usuario };
    const mestra = await C.abrirComDerivada(chaves, derivada, usuario);
    if (!mestra) throw new ErroNuvem('outro', 'A senha está certa, mas não abre os dados. Use o primeiro acesso com o código de recuperação.');
    return { derivada, usuario, chaves, mestra };
  }

  return {
    // Devolve { codigo, nova } quando a conta foi preparada agora (mostrar o código!).
    entrar: (email, senha) => tentar(async () => {
      const a = await abrir(email, senha);
      if (!a.chaves) return criarChaves(a.derivada, a.usuario);
      await guardarMestra(a.mestra, a.usuario);
      return { nova: false };
    }),

    // Com a senha provisória criada no painel. Se a conta já tinha dados, exige o código.
    primeiroAcesso: (email, provisoria, novaSenha, codigo = '') => tentar(async () => {
      const problema = conferirSenhaNova(novaSenha, email, provisoria);
      if (problema) throw new ErroNuvem('outro', problema);
      const { usuario } = await cliente.entrar(email, provisoria);
      conferirDono(usuario);
      const chaves = await cliente.lerChaves();
      const derivada = await C.derivarSenha(email, novaSenha);
      if (!chaves) {
        await cliente.trocarSenha(derivada.senhaLogin, provisoria);
        return criarChaves(derivada, usuario);
      }
      if (!codigo.trim()) throw new ErroNuvem('codigo', 'Esta conta já tem dados. Digite o código de recuperação para abri-los.');
      const mestra = await C.abrirComCodigo(chaves, codigo, usuario);
      if (!mestra) throw new ErroNuvem('codigo', 'Código de recuperação incorreto.');
      await trocarEnvelope({ mestra, chaves, derivada, senhaAtual: provisoria, usuario });
      return { nova: false };
    }),

    async trocarSenha(email, atual, novaSenha) {
      const problema = conferirSenhaNova(novaSenha, email, atual);
      if (problema) throw new ErroNuvem('outro', problema);
      const a = await abrir(email, atual);
      if (!a.chaves) throw new ErroNuvem('outro', 'Entre de novo antes de trocar a senha.');
      const derivada = await C.derivarSenha(email, novaSenha);
      await trocarEnvelope({ mestra: a.mestra, chaves: a.chaves, derivada, senhaAtual: a.derivada.senhaLogin, usuario: a.usuario });
    },

    async novoCodigo(email, senha) {
      const a = await abrir(email, senha);
      if (!a.chaves) throw new ErroNuvem('outro', 'Entre de novo antes de gerar o código.');
      const codigo = C.sortearCodigo();
      await cliente.gravarChaves({ ...a.chaves, recuperacao: await C.trancarComCodigo(a.mestra, codigo, a.usuario) });
      return codigo;
    },

    // Entra de novo com a senha: o servidor só aceita excluir logo depois disso. Não mexe no aparelho.
    async excluir(email, senha) {
      const { senhaLogin } = await C.derivarSenha(email, senha);
      try {
        await cliente.entrar(email, senhaLogin);
      } catch (e) {
        throw e.tipo === 'credencial' ? new ErroNuvem('credencial', 'Senha incorreta. Nada foi apagado.') : e;
      }
      try {
        await cliente.excluirConta();
      } catch (e) {
        throw e.tipo === 'rede' ? new ErroNuvem('rede', 'A internet caiu antes da resposta, e a conta pode ter sido excluída. Tente de novo.') : e;
      }
    },

    async cifrar(dados, usuario) {
      return C.cifrar(await this.chave(usuario), dados, usuario);
    },
    async decifrar(pacote, usuario) {
      const chave = await this.chave(usuario);
      try {
        return await C.decifrar(chave, pacote, usuario);
      } catch {
        throw new ErroNuvem('login', 'Não foi possível abrir os dados da nuvem. Entre de novo.');
      }
    },
    async chave(usuario) {
      const g = await cofre.ler();
      if (g?.usuario !== usuario) throw new ErroNuvem('login', 'Entre de novo para abrir seus dados.');
      return g.chave;
    },
  };
}
