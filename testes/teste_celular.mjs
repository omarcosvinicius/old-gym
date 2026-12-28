// "npm run celular": dados de exemplo válidos e nada do Supabase real (não abre o Chrome).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logica.js';
import { SUPABASE_URL } from '../js/config.js';
import { estadoExemplo } from './exemplo.mjs';
import { servir } from './navegador.mjs';

test('dados de exemplo são aceitos pelo app sem perder nada', () => {
  for (const hoje of [new Date(2026, 11, 28), new Date(2027, 0, 1), new Date(2028, 1, 29)]) {
    const e = estadoExemplo(hoje);
    assert.deepEqual(L.normalizarEstado(JSON.parse(JSON.stringify(e))), e);
    assert.equal(e.treinos.length, 4);
    assert.equal(e.avaliacoes.length, 3);
    assert.equal(e.registros[L.dataISO(hoje)], undefined);
    assert.ok(Object.keys(e.registros).every(d => d < L.dataISO(hoje)));
  }
});

test('o app servido usa só a nuvem simulada', async () => {
  const s = await servir(5690, { semCopia: true });
  try {
    const pegar = c => fetch('http://127.0.0.1:5690/' + c);
    const pagina = await (await pegar('')).text(), config = await (await pegar('js/config.js')).text();
    for (const t of [pagina, config]) {
      assert.ok(!t.includes(new URL(SUPABASE_URL).host));
      assert.ok(t.includes('http://localhost:5691'));
    }
    assert.equal((await pegar('sw.js')).status, 404);
    assert.equal((await pegar('js/app.js')).headers.get('cache-control'), 'no-store');
  } finally { s.parar(); }
});
