// Frases dos resumos (calendário e avaliação). Para trocar ou acrescentar, mexa só aqui:
// cada situação aceita quantas frases quiser, e o app reveza entre elas conforme o dia.
export const FRASES = {
  // Calendário: mês atual
  primeiro: ['Bora começar!', 'O ferro está esperando.'],
  comeco: ['O primeiro passo tá dado!', 'Começou, agora é constância.'],
  mesNovo: ['Mês novo, barra carregada.', 'Página nova, mesma disciplina.'],
  acima: ['Monstro! Acima da meta.', 'Aqui é trabalho dobrado!'],
  emDia: ['Tá pago! Ritmo de campeão.', 'Constância de gente grande.', 'Disciplina em dia!'],
  abaixo: ['Bora, ainda dá tempo!', 'O ferro sente sua falta.', 'Um treino de cada vez.'],
  volta: ['De volta ao ferro!', 'Voltar já é meio caminho.'],
  parado: ['Hora de tirar a poeira da barra.', 'Bora voltar? Um treino já conta.'],
  // Calendário: meses anteriores
  melhorMes: ['Seu melhor mês até agora!'],
  mesPassado: ['Balanço do mês.'],
  mesVazio: ['Mês sem treino marcado.'],
  // Avaliação física
  avPrimeira: ['Ponto de partida marcado.'],
  avRecomposicao: ['Trocou gordura por músculo!', 'Recomposição de respeito!'],
  avSecou: ['Secou sem perder músculo!', 'Definição chegando!'],
  avGanhouMassa: ['Ganhou massa, monstro!', 'O músculo apareceu!'],
  avVolume: ['Volume em construção.'],
  avPerdeuTudo: ['Secou, mas olho no músculo.'],
  avGordura: ['Hora de ajustar a rota.'],
  avMusculo: ['Alerta: o músculo caiu.'],
  avEstavel: ['Firme como a barra.', 'Manteve a forma.'],
  avPeso: ['Peso atualizado.'],
  avSemComparar: ['Avaliação registrada.'],
};

// O mesmo dia mostra sempre a mesma frase.
export function escolherFrase(tipo, data) {
  const lista = FRASES[tipo];
  return lista[Math.floor(Date.parse(data) / 86400000) % lista.length];
}
