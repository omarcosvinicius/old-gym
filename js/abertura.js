// Tela de abertura: 5 segundos, ou até um toque. Não aparece no meio de um treino.
// Script comum (não módulo), logo depois da tela no HTML, para decidir antes de ela ser desenhada.
(() => {
  const DURACAO = 5000;
  const ESPERA_IMAGENS = 1500; // internet lenta na primeira vez: não prende a pessoa aqui
  const tela = document.getElementById('abertura');
  tela.dataset.ativa = 'sim'; // o app.js confere: sem isto, este arquivo não carregou

  // Às vezes o Chrome desliga o sw.js no meio do carregamento e um arquivo falha, mesmo guardado
  // no aparelho. Recarrega uma vez só: sem internet na primeira visita, não fica em círculo.
  const JA_RECARREGOU = 'meu-treino-recarregou';
  function recuperar() {
    try {
      if (sessionStorage.getItem(JA_RECARREGOU)) return;
      sessionStorage.setItem(JA_RECARREGOU, '1');
    } catch {
      return;
    }
    location.reload();
  }
  // O que falhou antes deste script: confere pelo resultado (uma regra de cada CSS e as imagens).
  let falhou = !getComputedStyle(document.documentElement).getPropertyValue('--fundo') // estilo.css
    || getComputedStyle(tela).position !== 'fixed'                                     // abertura.css
    || [...tela.querySelectorAll('img')].some(i => i.complete && !i.naturalWidth);
  if (falhou) recuperar();
  window.addEventListener('error', e => {
    if (!['SCRIPT', 'LINK', 'IMG'].includes(e.target?.tagName)) return; // erro de código não é arquivo faltando
    falhou = true;
    recuperar();
  }, true);
  window.addEventListener('load', () => {
    try {
      if (!falhou) sessionStorage.removeItem(JA_RECARREGOU);
    } catch { /* armazenamento bloqueado */ }
  });

  let treinando = false;
  try {
    treinando = localStorage.getItem('meu-treino-andamento') !== null;
  } catch { /* armazenamento bloqueado: segue com a abertura */ }
  if (treinando) {
    tela.remove();
    return;
  }

  let saiu = false;
  function sair() {
    if (saiu) return;
    saiu = true;
    document.removeEventListener('keydown', sair);
    tela.classList.add('saindo');
    setTimeout(() => tela.remove(), 300);
  }
  // "click", e não "pointerdown": senão o mesmo toque acertaria o botão que está embaixo.
  tela.addEventListener('click', sair);
  document.addEventListener('keydown', sair);

  const imagens = Promise.all([...tela.querySelectorAll('img')].map(i => i.decode().catch(() => {})));
  const limite = new Promise(ok => setTimeout(ok, ESPERA_IMAGENS));
  Promise.race([imagens, limite]).then(() => {
    tela.classList.add('pronta');
    setTimeout(sair, DURACAO - 300); // os 300 ms finais são a saída
  });
})();
