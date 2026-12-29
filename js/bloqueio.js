// Exercício atual e próximo em uma notificação, que aparece também na tela de bloqueio.
// Opcional e por aparelho. O botão "Concluir" é tratado no sw.js, porque o celular pausa a página com a tela bloqueada:
// ele mostra o cartão seguinte e deixa um recado, que a página lê aqui quando volta a funcionar.
import * as L from './logica.js';
import * as S from './series.js';

const PREFERENCIA = 'meu-treino-bloqueio'; // localStorage
const RECADOS = 'treino-bloqueio'; // este nome também está no sw.js
const ETIQUETA = 'treino';

// "3 × 10, 16 kg em cada halter", com a carga que vale hoje
function linhas(ex, andamento) {
  const hoje = L.valoresDeHoje(andamento, ex);
  return ex.grupos.map((g, i) => {
    const carga = S.textoCarga(hoje[i].cargas);
    const series = [S.textoGrupo(g), S.textoTecnica(g)].filter(Boolean).join(' ');
    return [series, carga && carga + S.TIPOS_CARGA[ex.tipo].sufixo].filter(Boolean).join(', ');
  });
}

// silent: troca o texto sem apitar a cada exercício.
const opcoes = (body, actions) => ({ body, actions, tag: ETIQUETA, silent: true, icon: './icones/icone-192.png', badge: './icones/aba.png' });

// Um cartão para cada exercício por fazer (bi-set é um só), na ordem da ficha, e o último de treino terminado.
export function cartoes(estado, andamento) {
  const porFazer = L.emBlocos(L.acharTreino(estado, andamento.treino).exercicios)
    .map(bloco => bloco.filter(ex => !andamento.situacao[ex.id])).filter(bloco => bloco.length);
  const nome = bloco => bloco.map(ex => ex.nome).join(' + ');
  const lista = porFazer.map((bloco, i) => ({
    ids: bloco.map(ex => ex.id),
    titulo: nome(bloco),
    opcoes: opcoes([
      ...bloco.map(ex => (bloco.length > 1 ? `${ex.nome}: ` : '') + linhas(ex, andamento).join(' | ')),
      porFazer[i + 1] ? `Próximo: ${nome(porFazer[i + 1])}` : 'Último exercício',
      ...bloco.map(ex => ex.obs).filter(Boolean),
    ].join('\n'), [{ action: 'concluir', title: 'Concluir' }]),
  }));
  return [...lista, { ids: [], titulo: `Treino ${andamento.treino}: tudo feito`, opcoes: opcoes('Toque para abrir o app e concluir o treino.', []) }];
}

// atual(): { estado, andamento } de agora. marcar(ids): marca como feitos e redesenha.
export function criarBloqueio({ atual, marcar }) {
  const existe = 'Notification' in window && 'serviceWorker' in navigator && 'caches' in window;
  const ligado = () => existe && localStorage.getItem(PREFERENCIA) === '1' && Notification.permission === 'granted';
  let mostrado; // texto do último aviso; null = nenhum
  let fila = Promise.resolve(); // um de cada vez, para um aviso antigo não cobrir o novo

  async function lerRecados() {
    const { andamento } = atual();
    const cache = await caches.open(RECADOS);
    const pedidos = await cache.keys();
    const ids = [];
    for (const p of pedidos) {
      const r = await (await cache.match(p))?.json().catch(() => null);
      if (r && andamento && r.treino === andamento.treino && r.data === andamento.data) ids.push(r.id);
    }
    if (ids.length) marcar(ids); // grava antes de apagar o recado
    await Promise.all(pedidos.map(p => cache.delete(p)));
  }

  async function passo() {
    if (!ligado() && mostrado === null) return;
    const registro = await navigator.serviceWorker.ready;
    await lerRecados();
    const { estado, andamento } = atual();
    if (!ligado() || !andamento) {
      if (mostrado !== null) for (const n of await registro.getNotifications({ tag: ETIQUETA })) n.close();
      mostrado = null;
      return;
    }
    const dados = { treino: andamento.treino, data: andamento.data, cartoes: cartoes(estado, andamento) };
    const texto = JSON.stringify(dados);
    if (texto === mostrado) return; // também não volta se a pessoa dispensou o aviso
    const [primeiro] = dados.cartoes;
    await registro.showNotification(primeiro.titulo, { ...primeiro.opcoes, data: dados });
    mostrado = texto;
  }

  const atualizar = () => { if (existe) fila = fila.then(passo).catch(() => {}); };
  if (existe) {
    navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'recado-treino') atualizar(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') atualizar(); });
  }

  return {
    existe, ligado, atualizar,
    // Chamar dentro do clique. Devolve false se o celular não deixou.
    async ligar() {
      if (await Notification.requestPermission() !== 'granted') return false;
      localStorage.setItem(PREFERENCIA, '1');
      mostrado = undefined;
      atualizar();
      return true;
    },
    desligar() {
      localStorage.removeItem(PREFERENCIA);
      atualizar();
    },
  };
}
