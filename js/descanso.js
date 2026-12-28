// Descanso entre as séries: contagem, aviso e tela ligada durante o treino.
// O fim é guardado como horário: a conta continua certa mesmo se o celular pausar o app.
// Com a tela bloqueada ou em outro app, o celular pausa a página e o aviso pode atrasar.

let som = null;

// Os celulares só liberam som depois de um toque: chamar dentro do clique.
export function prepararSom() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // iPhone: não interrompe a música
    som ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (som.state !== 'running') som.resume().catch(() => {});
  } catch { /* sem som: fica o aviso na tela */ }
}

function avisar() {
  navigator.vibrate?.([200, 100, 200, 100, 400]); // o iPhone não tem vibração em apps web
  if (som?.state !== 'running') return;
  for (const [i, tom] of [660, 660, 880].entries()) {
    const inicio = som.currentTime + i * 0.22;
    const nota = som.createOscillator();
    const volume = som.createGain();
    nota.frequency.value = tom;
    volume.gain.setValueAtTime(0.35, inicio);
    volume.gain.exponentialRampToValueAtTime(0.001, inicio + 0.2);
    nota.connect(volume).connect(som.destination);
    nota.start(inicio);
    nota.stop(inicio + 0.2);
  }
}

const relogio = segundos => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

// mostrar(texto, acabou): atualiza a barra; mostrar(null) esconde.
export function criarDescanso(mostrar) {
  let timer = null;
  let fim = null;

  function parar() {
    clearInterval(timer);
    timer = null;
    fim = null;
    mostrar(null);
  }

  function atualizar() {
    const falta = Math.ceil((fim - Date.now()) / 1000);
    if (falta > 0) {
      mostrar(relogio(falta), false);
      return;
    }
    clearInterval(timer);
    timer = null;
    mostrar('Descanso acabou', true);
    avisar();
  }

  return {
    parar,
    // ate = horário do fim, em ms. Se já passou (app reaberto depois), não avisa.
    iniciar(ate) {
      clearInterval(timer);
      timer = null;
      fim = ate;
      if (!(fim > Date.now())) return parar();
      timer = setInterval(atualizar, 250);
      atualizar();
    },
  };
}

// ---------- Tela ligada ----------
let trava = null;
let querLigada = false;

export async function manterTelaLigada(sim) {
  querLigada = sim;
  try {
    if (sim && !trava && document.visibilityState === 'visible') {
      const nova = await navigator.wakeLock?.request('screen');
      if (!nova) return;
      if (!querLigada || trava) { nova.release(); return; }
      trava = nova;
      nova.addEventListener('release', () => { if (trava === nova) trava = null; });
    } else if (!sim && trava) {
      await trava.release();
    }
  } catch { /* celular antigo ou economia de bateria: a tela apaga normalmente */ }
}

// O celular solta a trava quando o app sai da frente.
document.addEventListener('visibilitychange', () => { if (querLigada) manterTelaLigada(true); });
