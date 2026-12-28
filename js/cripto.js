// Criptografia de ponta a ponta. Usa só o que já vem no navegador (Web Crypto).
//
//   senha da pessoa --PBKDF2--> raiz --HKDF--> 1) senha de login (é o que o Supabase recebe)
//                                         \--> 2) chave que abre o "envelope" da chave-mestra
//   chave-mestra (sorteada) --AES-256-GCM--> embaralha os dados
//
// A senha de verdade e a chave-mestra nunca saem do aparelho. A nuvem só guarda os dados
// embaralhados e a chave-mestra trancada (pela senha e pelo código de recuperação).
// Mudar qualquer texto ou número daqui impede abrir os dados já gravados.

const ITERACOES = 600000;
const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // sem I, L, O e U, que confundem
const TAM_CODIGO = 28; // 28 letras x 5 bits = 140 bits
const enc = new TextEncoder();
const { subtle } = globalThis.crypto;

const sortear = n => crypto.getRandomValues(new Uint8Array(n));

function paraB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
const deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));

const contextoDados = usuario => enc.encode(`meu-treino|dados|v1|${usuario}`);
const contextoChave = usuario => enc.encode(`meu-treino|chave|v1|${usuario}`);

async function trancar(chave, bytes, contexto) {
  const iv = sortear(12);
  const c = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: contexto }, chave, bytes);
  return { v: 1, iv: paraB64(iv), c: paraB64(new Uint8Array(c)) };
}

async function destrancar(chave, pacote, contexto) {
  if (pacote?.v !== 1) throw new Error('Formato de dados desconhecido. Atualize o app.');
  const r = await subtle.decrypt({ name: 'AES-GCM', iv: deB64(pacote.iv), additionalData: contexto }, chave, deB64(pacote.c));
  return new Uint8Array(r);
}

const hkdf = info => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(`meu-treino|${info}|v1`) });
const chaveAES = (raiz, info) => subtle.deriveKey(hkdf(info), raiz, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);

async function raizDaSenha(senha, sal) {
  const base = await subtle.importKey('raw', enc.encode(senha.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deB64(sal), iterations: ITERACOES }, base, 256);
  return subtle.importKey('raw', bits, 'HKDF', false, ['deriveBits', 'deriveKey']);
}

// ---------- Senha e código de recuperação ----------
export async function derivarSenha(email, senha) {
  const texto = `meu-treino|sal|v1|${email.trim().toLowerCase()}`;
  const sal = paraB64(new Uint8Array(await subtle.digest('SHA-256', enc.encode(texto))));
  const raiz = await raizDaSenha(senha, sal);
  const login = new Uint8Array(await subtle.deriveBits(hkdf('login'), raiz, 256));
  return {
    sal,
    chave: await chaveAES(raiz, 'envelope'),
    senhaLogin: paraB64(login) + 'aA1!', // final fixo: atende exigências de letra, número e símbolo
  };
}

export function sortearCodigo() {
  const letras = Array.from(sortear(TAM_CODIGO), b => ALFABETO[b & 31]).join('');
  return letras.match(/.{4}/g).join('-');
}

export function limparCodigo(codigo) {
  return String(codigo).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

async function chaveDoCodigo(codigo) {
  const raiz = await subtle.importKey('raw', enc.encode(limparCodigo(codigo)), 'HKDF', false, ['deriveKey']);
  return chaveAES(raiz, 'recuperacao');
}

// ---------- Chave-mestra ----------
export const sortearMestra = () => sortear(32);

// Para guardar no aparelho: dá para usar, mas o navegador não deixa copiar o conteúdo.
export const importarMestra = mestra => subtle.importKey('raw', mestra, 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function trancarComSenha(mestra, derivada, usuario) {
  return { sal: derivada.sal, ...await trancar(derivada.chave, mestra, contextoChave(usuario)) };
}

export async function trancarComCodigo(mestra, codigo, usuario) {
  return trancar(await chaveDoCodigo(codigo), mestra, contextoChave(usuario));
}

// Devolvem a chave-mestra, ou null se a senha/código não abrir.
export async function abrirComDerivada(chaves, derivada, usuario) {
  for (const envelope of chaves.senhas) {
    try {
      return await destrancar(derivada.chave, envelope, contextoChave(usuario));
    } catch { /* tenta o próximo */ }
  }
  return null;
}

export async function abrirComCodigo(chaves, codigo, usuario) {
  try {
    return await destrancar(await chaveDoCodigo(codigo), chaves.recuperacao, contextoChave(usuario));
  } catch {
    return null;
  }
}

// Para backup: aceita a senha ou o código, sem precisar de internet nem do e-mail.
export async function abrirComSegredo(chaves, segredo, usuario) {
  if (limparCodigo(segredo).length === TAM_CODIGO) {
    const m = await abrirComCodigo(chaves, segredo, usuario);
    if (m) return m;
  }
  for (const envelope of chaves.senhas) {
    const chave = await chaveAES(await raizDaSenha(segredo, envelope.sal), 'envelope');
    const m = await abrirComDerivada({ senhas: [envelope] }, { chave }, usuario);
    if (m) return m;
  }
  return null;
}

// ---------- Dados ----------
export const cifrar = (chave, dados, usuario) => trancar(chave, enc.encode(JSON.stringify(dados)), contextoDados(usuario));
export const decifrar = async (chave, pacote, usuario) =>
  JSON.parse(new TextDecoder().decode(await destrancar(chave, pacote, contextoDados(usuario))));
