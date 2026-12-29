// Abre o app em uma janela do tamanho de um celular, com nuvem simulada e dados de exemplo: npm run celular
// Nada chega ao Supabase real, e tudo é apagado ao fechar a janela.
import { rmSync } from 'node:fs';
import { servir, abrirChrome, esperarApp, entrarNaConta, CONTA } from './navegador.mjs';
import { estadoExemplo } from './exemplo.mjs';

const PORTA = 5590, LARGURA = 393, ALTURA = 852;

let servidor, chrome;
try {
  servidor = await servir(PORTA, { semCopia: true });
  chrome = await abrirChrome(PORTA + 2, [`--app=http://localhost:${PORTA}/`, `--window-size=${LARGURA + 16},900`,
    '--disable-background-mode', '--no-default-browser-check']);
  await esperarApp(chrome.ch, chrome.js);
} catch (e) {
  servidor?.parar();
  console.error(e.code === 'EADDRINUSE' ? 'O "npm run celular" já está aberto em outra janela. Feche a outra antes.'
    : `Não foi possível abrir: ${e.message}`);
  process.exit(1);
}
const { ch, perfil, cmd, js } = chrome;

ch.on('exit', () => {
  servidor.parar();
  try { rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* o Windows limpa depois */ }
  process.exit();
});
process.on('SIGINT', () => ch.kill());
process.on('uncaughtException', e => { console.error(`Algo falhou: ${e.message}`); ch.kill(); });

// Janela do tamanho do celular; em monitor baixo, a tela é reduzida para caber inteira.
const m = await js('return { bordaL: outerWidth - innerWidth, bordaA: outerHeight - innerHeight, livre: screen.availHeight }');
const escala = Math.min(1, (m.livre - m.bordaA) / ALTURA);
const { windowId } = await cmd('Browser.getWindowForTarget');
await cmd('Browser.setWindowBounds', { windowId, bounds: {
  top: 0, width: Math.ceil(LARGURA * escala) + m.bordaL, height: Math.ceil(ALTURA * escala) + m.bordaA } });
await cmd('Emulation.setDeviceMetricsOverride', { width: LARGURA, height: ALTURA, deviceScaleFactor: 0, mobile: true, scale: escala });
await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
await cmd('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' }); // o mouse vira dedo

await js(`localStorage.setItem('meu-treino-dados', ${JSON.stringify(JSON.stringify(estadoExemplo()))})`);
await entrarNaConta(js); // o app é só para quem tem conta
await cmd('Page.reload');

console.log(`
Old Academy aberto em tamanho de celular (${LARGURA} x ${ALTURA}), com dados de exemplo e nuvem simulada.

  Alterou o código?  Salve e aperte F5 na janela do app.
  Ver a tela de entrar:  Conta > Sair e apagar deste aparelho.
                     Para voltar: e-mail ${CONTA.email}, senha "${CONTA.senha}".
                     Não use a sua senha verdadeira.
  Encerrar:          feche a janela do app. Os dados do teste são apagados.
`);
