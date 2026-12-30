import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as L from '../js/logica.js';
import { criarCliente, criarSincronizador } from '../js/nuvem.js';
import { criarServidor } from './servidor_simulado.mjs';

const ler = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

function aparelho(srv, escolha = null) {
  const m = new Map();
  const armazem = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
  const a = { estado: L.estadoInicial(), avisos: [], perguntas: 0, escolha, hora: 0, armazem };
  a.cliente = criarCliente({ url: 'https://x.invalid', chave: 'publica', armazem, buscar: srv.fetch, agora: () => a.hora });
  a.sinc = criarSincronizador({
    cliente: a.cliente, armazem, cifrar: async d => d, decifrar: async d => d, lerLocal: () => a.estado, aplicar: d => { a.estado = d; },
    validar: L.normalizarEstado, temConteudo: L.temConteudo,
    escolher: async () => { a.perguntas++; return a.escolha; }, avisar: (t, x) => a.avisos.push([t, x]),
  });
  a.entrar = async (email = 'eu@teste.invalid') => {
    const s = await a.cliente.entrar(email, 'certa');
    if (!await a.cliente.lerChaves()) await a.cliente.criar(null, {});
    return s;
  };
  a.add = nome => { L.adicionarExercicio(a.estado, 'A', { nome }); a.sinc.marcarAlterado(); };
  a.nomes = () => a.estado.treinos[0].exercicios.map(e => e.nome);
  a.ultimo = () => a.avisos.at(-1)[0];
  return a;
}
const nomesNuvem = (srv, id = 'u1') => srv.tabela[id].dados.treinos[0].exercicios.map(e => e.nome);

test('primeiro login envia o que está no aparelho; aparelho novo recebe', async () => {
  const srv = criarServidor();
  const a = aparelho(srv);
  a.add('Supino');
  await a.entrar();
  await a.sinc.sincronizar();
  assert.deepEqual(nomesNuvem(srv), ['Supino']);
  assert.equal(a.ultimo(), 'ok');

  const b = aparelho(srv);
  await b.entrar();
  await b.sinc.sincronizar();
  assert.deepEqual(b.nomes(), ['Supino']);
  assert.equal(b.perguntas, 0);

  b.add('Remada');
  await b.sinc.sincronizar();
  await a.sinc.sincronizar();
  assert.deepEqual(a.nomes(), ['Supino', 'Remada']);
});

test('senha errada não entra nem guarda nada, e a senha nunca fica no aparelho', async () => {
  const a = aparelho(criarServidor());
  await assert.rejects(a.cliente.entrar('eu@teste.invalid', 'errada'), { tipo: 'credencial' });
  assert.equal(a.cliente.sessao(), null);
  await a.entrar();
  assert.ok(!a.armazem.getItem('meu-treino-sessao').includes('certa'));
});

test('sem internet guarda a pendência e envia depois', async () => {
  const srv = criarServidor();
  const a = aparelho(srv);
  await a.entrar();
  await a.sinc.sincronizar();
  srv.fora = true;
  a.add('Leg press');
  assert.equal(await a.sinc.sincronizar(), false);
  assert.equal(a.ultimo(), 'rede');
  assert.equal(a.sinc.estado().pendente, true);
  assert.ok(a.cliente.sessao(), 'falta de rede não derruba o login');
  srv.fora = false;
  await a.sinc.sincronizar();
  assert.deepEqual(nomesNuvem(srv), ['Leg press']);
  assert.equal(a.sinc.estado().pendente, false);
});

test('mudança dos dois lados: pergunta e não apaga nada sem resposta', async () => {
  for (const [escolha, esperado] of [[null, null], ['aparelho', 'De B'], ['nuvem', 'De A']]) {
    const srv = criarServidor();
    const a = aparelho(srv);
    const b = aparelho(srv, escolha);
    await a.entrar(); await a.sinc.sincronizar();
    await b.entrar(); await b.sinc.sincronizar();
    a.add('De A'); await a.sinc.sincronizar();
    b.add('De B'); await b.sinc.sincronizar();
    assert.equal(b.perguntas, 1);
    if (escolha) {
      assert.deepEqual(b.nomes(), [esperado]);
      assert.deepEqual(nomesNuvem(srv), [esperado]);
    } else {
      assert.deepEqual(b.nomes(), ['De B']);
      assert.deepEqual(nomesNuvem(srv), ['De A']);
      assert.equal(b.sinc.estado().pendente, true);
    }
  }
});

test('outro aparelho grava bem no meio: não passa por cima', async () => {
  const srv = criarServidor();
  const a = aparelho(srv, null);
  await a.entrar(); await a.sinc.sincronizar();
  a.add('Meu');
  srv.antesDeResponder = () => {
    srv.antesDeResponder = null;
    const outro = L.estadoInicial();
    L.adicionarExercicio(outro, 'A', { nome: 'Do outro' });
    srv.tabela.u1 = { dados: outro, revisao: srv.tabela.u1.revisao + 1 };
  };
  await a.sinc.sincronizar();
  assert.deepEqual(nomesNuvem(srv), ['Do outro']);
  assert.deepEqual(a.nomes(), ['Meu']);
  assert.equal(a.perguntas, 1);
});

test('edição feita durante a sincronização também vai para a nuvem', async () => {
  const srv = criarServidor();
  const a = aparelho(srv);
  await a.entrar(); await a.sinc.sincronizar();
  srv.antesDeResponder = () => { srv.antesDeResponder = null; a.add('No meio'); };
  await a.sinc.sincronizar();
  assert.deepEqual(a.nomes(), ['No meio']);
  assert.deepEqual(nomesNuvem(srv), ['No meio']);
});

test('acesso vencido renova sozinho; recusado pede login e mantém os dados', async () => {
  const srv = criarServidor();
  const a = aparelho(srv);
  await a.entrar(); await a.sinc.sincronizar();
  a.hora = 4000 * 1000;
  a.add('X');
  assert.equal(await a.sinc.sincronizar(), true);
  srv.tokens = {}; // o servidor invalidou o acesso
  assert.equal(await a.sinc.sincronizar(), true);
  srv.tokens = {}; srv.renovacoes = {};
  assert.equal(await a.sinc.sincronizar(), false);
  assert.equal(a.ultimo(), 'login');
  assert.equal(a.cliente.sessao(), null);
  assert.deepEqual(a.nomes(), ['X']);
});

test('dados de uma conta nunca vão para outra', async () => {
  const srv = criarServidor();
  const a = aparelho(srv);
  a.add('Segredo');
  await a.entrar(); await a.sinc.sincronizar();
  await a.cliente.entrar('amigo@teste.invalid', 'certa');
  assert.equal(await a.sinc.sincronizar(), false);
  assert.equal(srv.tabela.u2, undefined);
});

test('sair durante a sincronização não traz os dados de volta', async () => {
  const srv = criarServidor();
  const a = aparelho(srv);
  a.add('Supino');
  await a.entrar(); await a.sinc.sincronizar();
  srv.tabela.u1.revisao = 9;
  srv.antesDeResponder = async () => {
    srv.antesDeResponder = null;
    await a.cliente.sair(); a.sinc.esquecer(); a.estado = L.estadoInicial();
  };
  await a.sinc.sincronizar();
  assert.deepEqual(a.nomes(), []);
  assert.equal(a.sinc.estado().usuario, null);
});

test('app desatualizado não estraga dados de versão mais nova', async () => {
  const srv = criarServidor();
  const a = aparelho(srv);
  await a.entrar(); await a.sinc.sincronizar();
  srv.tabela.u1 = { dados: { ...L.estadoInicial(), versao: L.VERSAO + 1, novidade: 1 }, revisao: 5 };
  a.add('Y');
  assert.equal(await a.sinc.sincronizar(), false);
  assert.match(a.avisos.at(-1)[1], /versão mais nova/);
  assert.equal(srv.tabela.u1.dados.novidade, 1);
});

test('backup adulterado não injeta código pelos IDs', () => {
  const e = L.normalizarEstado({
    treinos: [{ id: 'A', exercicios: [{ id: '"><img src=x onerror=alert(1)>', nome: 'X' }] }],
    avaliacoes: [{ id: '"><script>', data: '2026-12-01' }],
  });
  assert.match(e.treinos[0].exercicios[0].id, /^[\w-]+$/);
  assert.match(e.avaliacoes[0].id, /^[\w-]+$/);
});

test('nenhum segredo nos arquivos publicados, e a página só fala com a nuvem configurada', () => {
  const config = ler('js/config.js').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  assert.doesNotMatch(config, /sb_secret|service_role|eyJ/);
  const url = config.match(/SUPABASE_URL = '(.*)'/)[1];
  const chave = config.match(/SUPABASE_CHAVE = '(.*)'/)[1];
  if (chave) assert.match(chave, /^sb_publishable_/);
  const csp = ler('index.html').match(/connect-src ([^;]*);/)[1].trim();
  assert.equal(csp, url ? `'self' ${url}` : "'self'");
  assert.doesNotMatch(ler('index.html'), /unsafe-|https?:\/\/(?!\S*supabase\.co)/);
});

test('a versão do app é a mesma no código e no package.json', async () => {
  const { VERSAO_APP } = await import('../js/logica.js');
  assert.equal(JSON.parse(ler('package.json')).version, VERSAO_APP);
});

test('todos os arquivos do app estão na lista para funcionar sem internet', () => {
  const raiz = new URL('../', import.meta.url);
  const lista = [...ler('sw.js').match(/ARQUIVOS = \[([^\]]*)\]/)[1].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]);
  // As partes e os corpos do avatar ficam de fora: só quem cria um avatar baixa, e só as que usa (guardadas na hora pelo sw.js).
  const pastas = ['js', 'css', 'icones'].flatMap(p => readdirSync(new URL(p, raiz)).map(f => `${p}/${f}`)).filter(f => !['icones/avatar', 'icones/corpo'].includes(f));
  for (const f of ['index.html', 'manifest.webmanifest', ...pastas]) assert.ok(lista.includes(f), `falta no sw.js: ${f}`);
  for (const f of lista) assert.ok(existsSync(new URL(f, raiz)), `não existe: ${f}`);
  for (const i of JSON.parse(ler('manifest.webmanifest')).icons) assert.ok(lista.includes(i.src), i.src);
  for (const [, f] of ler('index.html').matchAll(/(?:href|src)="([^"]*)"/g)) assert.ok(lista.includes(f), f);
});

test('o nome do app é Old Gym, e os identificadores internos não mudaram', () => {
  for (const f of ['index.html', 'manifest.webmanifest', 'js/app.js']) {
    assert.match(ler(f), /Old Gym/);
    assert.doesNotMatch(ler(f), /old.?academy/i);
  }
  // Trocar estes textos faria os dados e backups já gravados deixarem de abrir.
  assert.match(ler('js/app.js'), /CHAVE = 'meu-treino-dados'/);
  assert.match(ler('js/app.js'), /app: 'meu-treino'/);
  assert.match(ler('js/nuvem.js'), /'meu-treino-sessao'/);
});
