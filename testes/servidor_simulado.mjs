// Imita o pedaço do Supabase que o app usa (login + tabela "estados").
export function criarServidor() {
  const contas = { 'eu@teste.invalid': { id: 'u1', senha: 'certa' }, 'amigo@teste.invalid': { id: 'u2', senha: 'certa' } };
  const srv = { contas, falharTroca: false, semExcluir: false, comSenha: new Set(), tabela: {}, fora: false, pedidos: [], tokens: {}, renovacoes: {}, seq: 0, antesDeResponder: null };
  const resp = (status, corpo) => new Response(corpo === undefined ? null : JSON.stringify(corpo), { status });
  const abrir = (id, email, senha = false) => {
    const n = ++srv.seq;
    if (senha) srv.comSenha.add(`t${n}`);
    srv.tokens[`t${n}`] = id;
    srv.renovacoes[`r${n}`] = { id, email };
    return resp(200, { access_token: `t${n}`, refresh_token: `r${n}`, expires_in: 3600, user: { id, email } });
  };
  srv.fetch = async (endereco, op = {}) => {
    if (srv.fora) throw new TypeError('sem rede');
    const u = new URL(endereco);
    const corpo = op.body ? JSON.parse(op.body) : null;
    srv.pedidos.push({ corpo: op.body, metodo: op.method, caminho: u.pathname + u.search, headers: op.headers });
    if (!op.headers.apikey) return resp(401, {});
    if (u.pathname === '/auth/v1/token') {
      if (u.searchParams.get('grant_type') === 'password') {
        const c = contas[corpo.email];
        return c && c.senha === corpo.password ? abrir(c.id, corpo.email, true) : resp(400, {});
      }
      const r = srv.renovacoes[corpo.refresh_token];
      delete srv.renovacoes[corpo.refresh_token];
      return r ? abrir(r.id, r.email) : resp(400, {});
    }
    const id = srv.tokens[(op.headers.Authorization ?? '').replace('Bearer ', '')];
    if (!id) return resp(401, {});
    if (u.pathname === '/auth/v1/logout') return resp(204);
    if (u.pathname === '/auth/v1/user' && op.method === 'PUT') {
      if (srv.falharTroca) return resp(422, {});
      Object.values(contas).find(c => c.id === id).senha = corpo.password;
      return resp(200, {});
    }
    // supabase/4-excluir-conta.sql
    if (u.pathname === '/rest/v1/rpc/excluir_minha_conta' && op.method === 'POST' && !srv.semExcluir) {
      if (!srv.comSenha.has(op.headers.Authorization.replace('Bearer ', ''))) return resp(403, {});
      for (const [email, c] of Object.entries(contas)) if (c.id === id) delete contas[email];
      for (const [k, dono] of Object.entries(srv.tokens)) if (dono === id) delete srv.tokens[k];
      for (const [k, r] of Object.entries(srv.renovacoes)) if (r.id === id) delete srv.renovacoes[k];
      delete srv.tabela[id];
      return resp(204);
    }
    if (u.pathname !== '/rest/v1/estados') return resp(404, {});
    const linha = srv.tabela[id];
    if (op.method === 'GET') {
      const r = resp(200, linha ? [linha] : []);
      await srv.antesDeResponder?.();
      return r;
    }
    if (op.method === 'POST') {
      if (linha) return resp(409, {});
      srv.tabela[id] = { ...corpo, revisao: 1 };
      return resp(201, [{ revisao: 1 }]);
    }
    if (op.method === 'PATCH') {
      if (!linha || !['gte.0', `eq.${linha.revisao}`].includes(u.searchParams.get('revisao'))) return resp(200, []);
      srv.tabela[id] = { ...linha, ...corpo, revisao: linha.revisao + (corpo.dados ? 1 : 0) };
      return resp(200, [{ revisao: srv.tabela[id].revisao }]);
    }
    return resp(405, {});
  };
  return srv;
}
