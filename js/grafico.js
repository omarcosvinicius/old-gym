// Gráfico de linha em SVG, sem biblioteca. As cores ficam em css/estilo.css.
// O texto com o valor do ponto escolhido fica fora do SVG (ver cartaoGrafico em app.js).
import { dataBR, formatarNumero } from './logica.js';

const LARGURA = 340;
const ALTURA = 170;
const MARGEM = { cima: 14, baixo: 24, esquerda: 40, direita: 14 };

// Marcas "redondas" que cobrem os valores: 78,4 a 82,4 -> 78, 80, 82, 84
function marcas(min, max) {
  if (min === max) { min -= 1; max += 1; }
  const bruto = (max - min) / 3;
  const base = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 5, 10].map(m => m * base).find(p => p >= bruto);
  const lista = [];
  for (let i = Math.floor(min / passo); ; i++) {
    lista.push(Number((i * passo).toFixed(6)));
    if (i * passo >= max) return lista;
  }
}

// pontos: [{ data: '2026-12-01', valor: 80 }], do mais antigo para o mais novo.
export function graficoLinha(pontos, { rotulo, unidade = '' }) {
  const valores = pontos.map(p => p.valor);
  const ys = marcas(Math.min(...valores), Math.max(...valores));
  const tempos = pontos.map(p => Date.parse(p.data));
  const t0 = tempos[0];
  const duracao = tempos.at(-1) - t0;
  const util = LARGURA - MARGEM.esquerda - MARGEM.direita;
  const x = i => Math.round((MARGEM.esquerda + (duracao ? (tempos[i] - t0) / duracao : 0.5) * util) * 10) / 10;
  const y = v => Math.round((ALTURA - MARGEM.baixo - (v - ys[0]) / (ys.at(-1) - ys[0]) * (ALTURA - MARGEM.cima - MARGEM.baixo)) * 10) / 10;
  const ultimo = pontos.length - 1;
  const valor = p => `${formatarNumero(p.valor)}${unidade ? ` ${unidade}` : ''}`;

  const grade = ys.map(v => `
    <line class="graf-grade" x1="${MARGEM.esquerda}" x2="${LARGURA - MARGEM.direita}" y1="${y(v)}" y2="${y(v)}"/>
    <text class="graf-texto" x="${MARGEM.esquerda - 8}" y="${y(v) + 4}" text-anchor="end">${formatarNumero(v)}</text>`).join('');
  const datas = duracao
    ? `<text class="graf-texto" x="${MARGEM.esquerda}" y="${ALTURA - 5}">${dataBR(pontos[0].data)}</text>
       <text class="graf-texto" x="${LARGURA - MARGEM.direita}" y="${ALTURA - 5}" text-anchor="end">${dataBR(pontos[ultimo].data)}</text>`
    : `<text class="graf-texto" x="${x(0)}" y="${ALTURA - 5}" text-anchor="middle">${dataBR(pontos[0].data)}</text>`;
  // Com muitos pontos, só o escolhido ganha bolinha. A faixa de toque vai até a metade do vizinho.
  const alvos = pontos.map((p, i) => {
    const de = i ? (x(i - 1) + x(i)) / 2 : 0;
    const ate = i < ultimo ? (x(i) + x(i + 1)) / 2 : LARGURA;
    return `<g class="graf-ponto${i === ultimo ? ' escolhido' : ''}" data-ponto="${dataBR(p.data)}: ${valor(p)}">
      <rect class="graf-alvo" x="${de}" y="0" width="${Math.max(ate - de, 1)}" height="${ALTURA}"/>
      <line class="graf-mira" x1="${x(i)}" x2="${x(i)}" y1="${MARGEM.cima}" y2="${ALTURA - MARGEM.baixo}"/>
      <circle class="graf-bola${pontos.length > 15 ? ' so-escolhida' : ''}" cx="${x(i)}" cy="${y(p.valor)}" r="4.5"/>
    </g>`;
  }).join('');

  return `<svg class="grafico" viewBox="0 0 ${LARGURA} ${ALTURA}" role="img" aria-label="${rotulo}: de ${valor(pontos[0])} em ${dataBR(pontos[0].data)} para ${valor(pontos[ultimo])} em ${dataBR(pontos[ultimo].data)}">
    ${grade}${datas}
    <polyline class="graf-linha" points="${pontos.map((p, i) => `${x(i)},${y(p.valor)}`).join(' ')}"/>
    ${alvos}
  </svg>`;
}
