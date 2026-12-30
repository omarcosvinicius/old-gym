// Qual dos 10 corpos do avatar combina com a avaliação (regra aprovada pelo Marcos em 30/12/2026).
// Gordura e músculo são separados: pouca gordura sozinha não deixa o avatar forte.
// Os limites são para homens. Testado em testes/teste_avatar.mjs.

const GORDURA = [14, 22, 30];     // %: pouca, média, mais; daí em diante, muito alta
const CINTURA_ALTA = 0.6;         // cintura / altura: as dobras costumam subestimar a gordura muito alta
const MUSCULO = [18.5, 21.5];     // massa magra / altura²: pouco, médio, muito
const EXTRA_COM_GORDURA = 1.5;    // a massa magra também sobe com o peso: exige mais de quem tem mais gordura

const entre = (v, min, max) => typeof v === 'number' && v >= min && v <= max;

// null = falta peso, altura ou % de gordura (ou o valor não faz sentido): aparece só o busto.
export function escolherCorpo({ peso, altura, percGordura, cintura } = {}) {
  const cm = entre(altura, 1, 2.5) ? altura * 100 : altura; // digitou em metros
  if (!entre(peso, 30, 350) || !entre(cm, 120, 230) || !entre(percGordura, 2, 70)) return null;
  if (percGordura >= GORDURA[2] || (entre(cintura, 40, 250) && cintura / cm >= CINTURA_ALTA)) return 'c10';
  const gordura = percGordura < GORDURA[0] ? 0 : percGordura < GORDURA[1] ? 1 : 2;
  const magra = peso * (1 - percGordura / 100) / (cm / 100) ** 2 - (gordura === 2 ? EXTRA_COM_GORDURA : 0);
  const musculo = magra < MUSCULO[0] ? 0 : magra <= MUSCULO[1] ? 1 : 2;
  return `c${musculo * 3 + gordura + 1}`;
}
