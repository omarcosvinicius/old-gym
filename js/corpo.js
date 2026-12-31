// Os 10 corpos do avatar. A pessoa escolhe o primeiro (decisão do Marcos, 31/12/2026): a avaliação não mostra a definição dos
// músculos. O calculado (escolherCorpo, regra de 30/12/2026) é só a sugestão, e as avaliações seguintes mudam o corpo pela diferença.
// Gordura e músculo são separados: pouca gordura sozinha não deixa o avatar forte.
// Os limites são para homens. Testado em testes/teste_avatar.mjs.

const GORDURA = [14, 22, 30];     // %: pouca, média, mais; daí em diante, muito alta
const CINTURA_ALTA = 0.6;         // cintura / altura: as dobras costumam subestimar a gordura muito alta
const MUSCULO = [18.5, 21.5];     // massa magra / altura²: pouco, médio, muito
const EXTRA_COM_GORDURA = 1.5;    // a massa magra também sobe com o peso: exige mais de quem tem mais gordura

export const CORPOS = Array.from({ length: 10 }, (_, i) => `c${i + 1}`); // c1 a c9: músculo * 3 + gordura + 1; c10: gordura muito alta

const entre = (v, min, max) => typeof v === 'number' && v >= min && v <= max;

const faixa = (v, limites) => limites.filter(l => v >= l).length;

// Percentual de gordura e massa magra / altura². null = falta algum dado ou o valor não faz sentido.
export function medirCorpo({ peso, altura, percGordura } = {}) {
  const cm = entre(altura, 1, 2.5) ? altura * 100 : altura; // digitou em metros
  if (!entre(peso, 30, 350) || !entre(cm, 120, 230) || !entre(percGordura, 2, 70)) return null;
  return { cm, gordura: percGordura, magra: peso * (1 - percGordura / 100) / (cm / 100) ** 2 };
}

// null = falta peso, altura ou % de gordura (ou o valor não faz sentido): aparece só o busto.
export function escolherCorpo(avaliacao = {}) {
  const medida = medirCorpo(avaliacao);
  if (!medida) return null;
  const { cintura } = avaliacao, { cm, gordura: percGordura } = medida;
  if (percGordura >= GORDURA[2] || (entre(cintura, 40, 250) && cintura / cm >= CINTURA_ALTA)) return 'c10';
  const gordura = faixa(percGordura, GORDURA);
  const magra = medida.magra - (gordura === 2 ? EXTRA_COM_GORDURA : 0);
  const musculo = magra < MUSCULO[0] ? 0 : magra <= MUSCULO[1] ? 1 : 2;
  return `c${musculo * 3 + gordura + 1}`;
}

// A escolha guardada nos dados: { inicial, avaliacao, gordura, magra }, com as medidas do dia da escolha. null = não escolheu.
export function limparCorpo(c) {
  if (!c || typeof c !== 'object' || !CORPOS.includes(c.inicial) || !entre(c.gordura, 2, 70) || !entre(c.magra, 1, 250)) return null;
  const avaliacao = typeof c.avaliacao === 'string' ? c.avaliacao.slice(0, 64) : '';
  return { inicial: c.inicial, avaliacao, gordura: c.gordura, magra: c.magra };
}

// Cada corpo ocupa uma faixa, e a pessoa começa no meio da faixa do corpo que escolheu. Assim, ninguém muda de corpo por
// uma diferença pequena: são 4 pontos no percentual de gordura ou 1,5 de massa magra / altura² (uns 4,5 kg em 1,75 m).
const MEIO_GORDURA = [10, 18, 26, 34];
const MEIO_MUSCULO = [17, 20, 23];

export function corpoComEvolucao(inicial, antes, agora) {
  const n = CORPOS.indexOf(inicial), muitoAlta = n === 9;
  const gordura = faixa(MEIO_GORDURA[muitoAlta ? 3 : n % 3] + agora.gordura - antes.gordura, GORDURA);
  if (gordura === 3) return 'c10';
  const magra = MEIO_MUSCULO[muitoAlta ? 1 : Math.floor(n / 3)] + agora.magra - antes.magra; // o c10 não diz o músculo: vale o médio
  return `c${(magra < MUSCULO[0] ? 0 : magra <= MUSCULO[1] ? 1 : 2) * 3 + gordura + 1}`;
}
