// Criptografia de verdade, com o servidor simulado.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';
import * as C from '../js/cripto.js';
import { criarCliente, criarSincronizador } from '../js/nuvem.js';
import { criarConta, conferirSenhaNova } from '../js/conta.js';
import { criarServidor } from './servidor_simulado.mjs';

const EU = 'eu@teste.invalid';
const SENHA = 'cavalo bateria grampo';
const OUTRA = 'janela azul no telhado';

function aparelho(srv) {
  const m = new Map();
  let guardado = null;
  const armazem = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
  const cofre = { ler: async () => guardado, guardar: async v => { guardado = v; }, apagar: async () => { guardado = null; } };
  const a = { estado: L.estadoInicial(), avisos: [], cofre, armazem };
  a.cliente = criarCliente({ url: 'https://x.invalid', chave: 'publica', armazem, buscar: srv.fetch });
  a.conta = criarConta({ cliente: a.cliente, cofre });
  a.sinc = criarSincronizador({
    cliente: a.cliente, armazem, cifrar: (d, u) => a.conta.cifrar(d, u), decifrar: (d, u) => a.conta.decifrar(d, u),
    lerLocal: () => a.estado, aplicar: d => { a.estado = d; }, validar: L.normalizarEstado, temConteudo: L.temConteudo,
    escolher: async () => null, avisar: (t, x) => a.avisos.push([t, x]),
  });
  a.nomes = () => a.estado.treinos[0].exercicios.map(e => e.nome);
  return a;
}

async function contaComDados() {
  const srv = criarServidor();
  const a = aparelho(srv);
  L.adicionarExercicio(a.estado, 'A', { nome: 'Supino secreto' });
  const { codigo } = await a.conta.primeiroAcesso(EU, 'certa', SENHA);
  assert.equal(await a.sinc.sincronizar(), true);
  return { srv, a, codigo };
}

// Em paralelo: derivar a senha é lento de propósito, e cada teste tem o próprio servidor.
describe('conta', { concurrency: 4 }, () => {
test('o servidor nunca recebe os dados, a senha, o código nem a chave', async () => {
  const { srv, a, codigo } = await contaComDados();
  const b = aparelho(srv);
  await b.conta.entrar(EU, SENHA);
  await b.sinc.sincronizar();
  assert.deepEqual(b.nomes(), ['Supino secreto'], 'outro aparelho abre com a senha');

  const visto = JSON.stringify([srv.pedidos, srv.tabela, srv.contas]);
  for (const segredo of ['Supino', 'treinos', 'exercicios', SENHA, codigo, C.limparCodigo(codigo)]) {
    assert.ok(!visto.includes(segredo), `vazou: ${segredo}`);
  }
  assert.deepEqual(Object.keys(srv.tabela.u1.dados).sort(), ['c', 'iv', 'v']);
  assert.equal((await a.cofre.ler()).chave.extractable, false);
});

test('senha errada, código errado e dados adulterados não abrem', async () => {
  const { srv } = await contaComDados();
  const b = aparelho(srv);
  await assert.rejects(b.conta.entrar(EU, OUTRA), { tipo: 'credencial' });
  assert.equal(b.cliente.sessao(), null);

  const { chaves, dados } = srv.tabela.u1;
  assert.equal(await C.abrirComSegredo(chaves, OUTRA, 'u1'), null);
  assert.equal(await C.abrirComCodigo(chaves, C.sortearCodigo(), 'u1'), null);
  assert.equal(await C.abrirComSegredo(chaves, SENHA, 'u2'), null, 'envelope de uma conta não serve em outra');
  const chave = await C.importarMestra(await C.abrirComSegredo(chaves, SENHA, 'u1'));
  await assert.rejects(C.decifrar(chave, dados, 'u2'));
  await assert.rejects(C.decifrar(chave, { ...dados, c: (dados.c[0] === 'A' ? 'B' : 'A') + dados.c.slice(1) }, 'u1'));
});

test('esqueceu a senha: provisória + código recupera tudo; sem o código, não', async () => {
  const { srv, codigo } = await contaComDados();
  srv.contas[EU].senha = 'provisoria-nova';
  const b = aparelho(srv);
  await assert.rejects(b.conta.primeiroAcesso(EU, 'provisoria-nova', OUTRA), { tipo: 'codigo' });
  await assert.rejects(b.conta.primeiroAcesso(EU, 'provisoria-nova', OUTRA, C.sortearCodigo()), { tipo: 'codigo' });
  assert.equal(srv.contas[EU].senha, 'provisoria-nova', 'não troca a senha se o código falhar');
  await b.conta.primeiroAcesso(EU, 'provisoria-nova', OUTRA, codigo.toLowerCase().replaceAll('-', ' '));
  await b.sinc.sincronizar();
  assert.deepEqual(b.nomes(), ['Supino secreto']);
  assert.equal(srv.tabela.u1.chaves.senhas.length, 1);
});

test('trocar a senha: só a nova abre, e os dados continuam', async () => {
  const { srv, a } = await contaComDados();
  const antes = srv.tabela.u1.revisao;
  await a.conta.trocarSenha(EU, SENHA, OUTRA);
  assert.equal(srv.tabela.u1.revisao, antes, 'não conta como mudança nos dados');
  assert.equal(await C.abrirComSegredo(srv.tabela.u1.chaves, SENHA, 'u1'), null);
  const b = aparelho(srv);
  await assert.rejects(b.conta.entrar(EU, SENHA), { tipo: 'credencial' });
  await b.conta.entrar(EU, OUTRA);
  await b.sinc.sincronizar();
  assert.deepEqual(b.nomes(), ['Supino secreto']);
});

test('troca de senha que falha no meio não tranca ninguém para fora', async () => {
  const { srv, a } = await contaComDados();
  srv.falharTroca = true;
  await assert.rejects(a.conta.trocarSenha(EU, SENHA, OUTRA));
  const b = aparelho(srv);
  await b.conta.entrar(EU, SENHA);
  assert.equal(await b.sinc.sincronizar(), true);
  assert.deepEqual(b.nomes(), ['Supino secreto']);
});

test('código novo substitui o antigo', async () => {
  const { srv, a, codigo } = await contaComDados();
  const novo = await a.conta.novoCodigo(EU, SENHA);
  assert.equal(await C.abrirComCodigo(srv.tabela.u1.chaves, codigo, 'u1'), null);
  assert.ok(await C.abrirComCodigo(srv.tabela.u1.chaves, novo, 'u1'));
});

test('preparo interrompido depois da troca de senha: o login normal termina', async () => {
  const srv = criarServidor();
  srv.contas[EU].senha = (await C.derivarSenha(EU, SENHA)).senhaLogin;
  const r = await aparelho(srv).conta.entrar(EU, SENHA);
  assert.equal(r.nova, true);
  assert.match(r.codigo, /^([0-9A-Z]{4}-){6}[0-9A-Z]{4}$/);
});

test('linha apagada no painel: não apaga o aparelho e recria no próximo login', async () => {
  const { srv, a } = await contaComDados();
  delete srv.tabela.u1;
  assert.equal(await a.sinc.sincronizar(), false);
  assert.deepEqual(a.nomes(), ['Supino secreto']);
  const r = await a.conta.entrar(EU, SENHA);
  assert.equal(r.nova, true);
  a.sinc.esquecer();
  await a.sinc.sincronizar();
  const b = aparelho(srv);
  await b.conta.entrar(EU, SENHA);
  await b.sinc.sincronizar();
  assert.deepEqual(b.nomes(), ['Supino secreto']);
});

test('excluir a conta: exige a senha, apaga login e dados, e só os da própria pessoa', async () => {
  const { srv, a } = await contaComDados();
  const amigo = aparelho(srv);
  await amigo.conta.primeiroAcesso('amigo@teste.invalid', 'certa', OUTRA);
  const outroCelular = aparelho(srv);
  await outroCelular.conta.entrar(EU, SENHA);
  await outroCelular.sinc.sincronizar();

  await assert.rejects(a.conta.excluir(EU, OUTRA), /Senha incorreta. Nada foi apagado/);
  assert.ok(srv.tabela.u1 && srv.contas[EU]);
  assert.equal(await a.sinc.sincronizar(), true, 'senha errada não derruba a sessão');

  await a.conta.excluir(EU, SENHA);
  assert.equal(srv.tabela.u1, undefined);
  assert.equal(srv.contas[EU], undefined);
  assert.ok(srv.tabela.u2 && srv.contas['amigo@teste.invalid'], 'a conta do amigo continua');
  assert.ok(!JSON.stringify(srv.pedidos).includes(SENHA));

  assert.equal(await outroCelular.sinc.sincronizar(), false);
  assert.equal(outroCelular.cliente.sessao(), null, 'o outro celular perde o acesso');
  assert.deepEqual(outroCelular.nomes(), ['Supino secreto']);
  await assert.rejects(a.conta.entrar(EU, SENHA), { tipo: 'credencial' });
});

test('excluir a conta: sem login recente, sem a função no banco ou sem internet, nada se perde', async () => {
  const { srv, a } = await contaComDados();
  srv.comSenha.clear();
  await assert.rejects(a.cliente.excluirConta(), /código 403/);
  srv.semExcluir = true;
  await assert.rejects(a.conta.excluir(EU, SENHA), /não está disponível/);
  srv.semExcluir = false;
  srv.fora = true;
  await assert.rejects(a.conta.excluir(EU, SENHA), { tipo: 'rede' });
  srv.fora = false;
  assert.ok(srv.tabela.u1 && srv.contas[EU]);
  assert.deepEqual(a.nomes(), ['Supino secreto']);
});

test('regras da senha nova', () => {
  assert.match(conferirSenhaNova('curta', EU), /12/);
  assert.match(conferirSenhaNova('aaaaaaaaaaaaaaa', EU), /repetitiva/);
  assert.match(conferirSenhaNova('marcos-12345678', 'marcos@x.invalid'), /e-mail/);
  assert.match(conferirSenhaNova(SENHA, 'marcos@x.invalid', SENHA), /diferente/);
  assert.equal(conferirSenhaNova(SENHA, 'marcos@x.invalid'), null);
});
});
