// Dados inventados para o "npm run celular", com datas sempre próximas de hoje.
import * as L from '../js/logica.js';

export function estadoExemplo(hoje = new Date()) {
  const dia = atras => L.dataISO(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - atras));
  const e = L.estadoInicial();
  L.adicionarTreino(e);
  const fichas = {
    A: ['Peito, ombro e tríceps', [
      ['Supino reto', '4', '8-12', 22, 'Descer devagar, banco na posição 3'],
      ['Desenvolvimento com halteres', '3', '10', 16, ''],
      ['Tríceps corda', '4', '12', 25, '']]],
    B: ['Costas e bíceps', [
      ['Puxada na frente', '4', '10', 50, ''],
      ['Remada baixa', '3', '10-12', 45, 'Segurar 1 segundo atrás'],
      ['Rosca direta', '3', '12', 12, '']]],
    C: ['Pernas', [
      ['Leg press', '4', '12', 120, ''],
      ['Cadeira extensora', '3', '15', 40, ''],
      ['Panturrilha em pé', '4', '20', 60, '']]],
    D: ['Abdômen e cardio', [
      ['Prancha', '3', '40 segundos', null, ''],
      ['Esteira', '', '20 minutos', null, '']]],
  };
  for (const [id, [foco, exercicios]] of Object.entries(fichas)) {
    L.definirFoco(e, id, foco);
    for (const [nome, series, repeticoes, kg, obs] of exercicios) {
      const ex = L.adicionarExercicio(e, id, { nome, series, repeticoes, carga: kg ? `${kg} kg` : '', obs });
      if (kg) ex.historico = [56, 35, 14].map((atras, i) => ({ data: dia(atras), carga: `${kg - (2 - i) * 2} kg` }));
    }
  }
  // Hoje fica livre, para testar o modo treino.
  [2, 4, 6, 9, 11, 13, 16, 18, 20, 23, 25, 27, 30, 32, 34].forEach((atras, i) => L.marcarDia(e, dia(atras), 'ABCD'[i % 4]));
  [[180, 86, 95], [90, 82.4, 90], [10, 80, 87.5]].forEach(([atras, peso, cintura], i) => L.salvarAvaliacao(e, {
    data: dia(atras), peso, altura: 178, cintura, torax: 101 + i, bicepsDireito: 35 + i / 2, bicepsEsquerdo: 34.5 + i / 2,
    subescapular: 16 - i * 2, tricipital: 13 - i, abdominal: 24 - i * 3, suprailiaca: 18 - i * 2,
  }));
  return e;
}
