// Textos da página de ajuda e do botão "Ver exemplos" do cadastro. Só texto fixo, sem nada digitado pela pessoa.
const linha = (series, carga, tecnica = '') => `<span class="g"><span>${series}${tecnica ? ` <em>${tecnica}</em>` : ''}</span><b>${carga}</b></span>`;
const exemplo = (nome, linhas, tipo = '') => `<div class="exemplo"><strong>${nome}</strong>${linhas.join('')}${tipo ? `<p class="tipo">${tipo}</p>` : ''}</div>`;

const CADASTRO = [
  ['Todas as séries iguais', `<p>Preencha uma linha só: quantas séries, quantas repetições e a carga.</p>
    ${exemplo('Tríceps corda', [linha('4 × 12', '30 kg')])}`],
  ['Repetições ou cargas diferentes (pirâmide)', `<p>Toque em <b>Adicionar séries diferentes</b> e use uma linha para cada grupo.</p>
    ${exemplo('Remada baixa', [linha('2 × 12', '40 kg'), linha('2 × 10', '45 kg'), linha('1 × 6', '50 kg')])}`],
  ['Faixa de repetições', '<p>Se a ficha pede de 8 a 10 repetições, escreva <b>8-10</b>.</p>'],
  ['Como anotar a carga', `<p><b>Total:</b> o número da máquina ou da polia, ou o peso todo.</p>
    <p><b>Cada lado:</b> o peso colocado em um lado da barra ou da máquina. Não precisa contar a barra.</p>
    <p><b>Cada halter:</b> o peso de um halter só.</p>
    <p><b>Sem carga:</b> prancha, abdominal ou peso do corpo.</p>
    <p>Anote sempre do mesmo jeito. Assim o app compara certo.</p>
    ${exemplo('Rosca direta', [linha('3 × 10', '14 kg')], 'Peso de cada halter')}`],
  ['Drop-set', `<p>Baixar a carga e continuar sem descansar. Toque em <b>⋮</b> na linha, escolha <b>Drop-set</b> e separe com <b>+</b>: repetições 10+10 e carga 20+15.</p>
    ${exemplo('Elevação na polia', [linha('3 × 10+10', '20 + 15 kg', 'drop-set')])}`],
  ['Cluster', `<p>Uma série dividida em blocos, com pausas curtas. Toque em <b>⋮</b>, escolha <b>Cluster</b>, escreva os blocos (5+5+5) e a pausa em segundos.</p>
    ${exemplo('Remada no cabo', [linha('2 × 10', '40 kg'), linha('3 × 5+5+5', '50 kg', 'cluster, 15s')])}`],
  ['Isometria', `<p>Segurar parado e depois repetir. Toque em <b>⋮</b>, escolha <b>Isometria</b> e informe quantos segundos segura.</p>
    ${exemplo('Cadeira adutora', [linha('3 × 15s + 12', '35 kg', 'isometria')])}`],
  ['Exercício por tempo', `<p>Toque em <b>⋮</b>, escolha <b>Por tempo</b> e escreva <b>40s</b> ou <b>1min15s</b>.</p>
    ${exemplo('Prancha', [linha('3 × 1min15s', '')])}`],
  ['Bi-set', '<p>Cadastre os dois exercícios, um depois do outro. Na ficha, toque em <b>⋮</b> no primeiro e escolha <b>Fazer junto com o próximo</b>. Cada um guarda a própria carga. Para um tri-set, ligue também o segundo ao terceiro.</p>'],
  ['Máquina e ajustes', '<p>Um lembrete seu: o número ou o nome da máquina, a posição do banco, a pegada. Aparece na ficha e durante o treino.</p>'],
];

const TREINO = [
  ['Fiz diferente do planejado', '<p>Durante o treino, tudo já vem preenchido com a ficha. Toque no número da repetição ou na carga para mudar <b>só naquele dia</b>. Se saiu como planejado, toque direto em <b>Concluir</b>.</p>'],
  ['Exercício na tela de bloqueio', `<p>Em <b>Conta</b>, ligue <b>Treino na tela de bloqueio</b>. Durante o treino, uma notificação mostra o exercício atual e o próximo, na ordem da ficha.</p>
    <p>O botão <b>Concluir</b> da notificação marca o exercício como planejado e passa para o próximo. Para mudar repetição ou carga, abra o app.</p>
    <p><b>No smartwatch:</b> abra o aplicativo do relógio no celular, entre em Notificações e libere o <b>Old Gym</b> na lista de aplicativos. Com o app instalado, é ele que precisa ser liberado, não o Chrome.</p>`],
  ['Quando a ficha muda', '<p>Se você usou outra carga ou ficou mais tempo do que o planejado, o app pergunta no fim se quer atualizar a ficha. As cargas menores vêm desmarcadas: marque só se quiser baixar a ficha. Em <b>Só hoje</b>, nada muda.</p>'],
  ['Como o app compara a evolução', `<p>Cada grupo é comparado com ele mesmo: séries de 8 com séries de 8.</p>
    <p><b>Evoluiu:</b> subiu a carga ou fez mais repetições com a mesma carga.</p>
    <p><b>Mais carga, menos repetições:</b> o app mostra a troca, sem dizer se foi melhor ou pior.</p>
    <p><b>Abaixo do último:</b> um dia ruim acontece. O próximo treino mostra para onde vai.</p>
    <p>Para ver, toque nas séries do exercício, na ficha.</p>`],
  ['Dicas de treino', `<p>Na aba Treinos, o app pode mostrar uma dica por vez, calculada no seu aparelho pelo histórico:</p>
    <p><b>Pronto para evoluir:</b> você cumpriu o planejado em 3 treinos seguidos com a mesma carga.</p>
    <p><b>Segure antes de subir:</b> 2 treinos seguidos ficaram abaixo do planejado.</p>
    <p><b>Hora de variar:</b> carga e repetições iguais há 6 semanas ou mais.</p>
    <p><b>Cuide da massa magra:</b> ela caiu na avaliação e as cargas também.</p>
    <p>A dica depende do que você anota: se fez menos repetições, mude o número antes de concluir. Ela nunca altera a ficha e não substitui o seu professor. Para desligar, vá em <b>Conta</b>.</p>`],
  ['O que é o botão Conferir', '<p>O exercício veio do cadastro antigo e algo não ficou claro, como "14/14", que pode ser cada lado ou cada halter. Abra, confira e salve.</p>'],
];

const AVALIACAO = [
  ['Percentual de gordura', `<p>O app calcula pelo protocolo de <b>Faulkner</b>. Ele usa 4 dobras de pele, em milímetros: subescapular, tricipital, abdominal e supra-ilíaca. O resultado é uma estimativa.</p>
    <p><b>A sua avaliação usa outro protocolo?</b> Pollock e bioimpedância, por exemplo, dão valores diferentes. Digite o percentual que veio nela por cima do calculado: o app passa a usar o seu número.</p>
    <p><b>Use sempre o mesmo protocolo</b>, de preferência com o mesmo avaliador. Trocar pode parecer ganho ou perda de gordura que não aconteceu.</p>
    <p>Ao abrir uma avaliação, o app mostra se o percentual foi calculado ou digitado.</p>`],
  ['Meu avatar', `<p>É opcional. Na aba <b>Avaliações</b>, toque em <b>Criar avatar</b> e escolha rosto, cabelo, barba, roupa e cores. Toque no desenho para ver o corpo inteiro e, ali, em <b>Editar</b> para mudar.</p>
    <p><b>Você escolhe o primeiro corpo.</b> Toque no mais parecido com o seu. O app marca uma sugestão, mas a avaliação não mostra a definição dos músculos: vale o que você vê no espelho.</p>
    <p><b>Depois, ele acompanha as avaliações.</b> O app compara a última completa com a do dia da escolha e muda o desenho quando a diferença é grande: uns 4 pontos no percentual de gordura, ou uns 4 a 5 kg de massa magra. Para trocar à mão, toque em <b>Editar</b> e em <b>Corpo</b>. A comparação recomeça dali.</p>
    <p>É um desenho aproximado, não uma medida. Para escolher o corpo, é preciso ter uma avaliação com peso, altura e percentual de gordura. Uma avaliação nova sem esses dados não muda o desenho.</p>
    <p>O app guarda só as escolhas, criptografadas como o resto dos seus dados. Nenhuma foto é usada. Para tirar, vá em <b>Conta</b>.</p>`],
];

const CONTA = [
  ['Excluir a conta', '<p>Em <b>Conta</b>, no fim da página, toque em <b>Excluir minha conta</b> e digite a senha. O seu acesso e todos os dados são apagados na hora, da nuvem e do aparelho, e não dá para desfazer. Se quiser guardar uma cópia, exporte um backup antes.</p><p>Para sair só deste aparelho, sem perder nada, use <b>Sair e apagar deste aparelho</b>.</p>'],
];

const lista = topicos => topicos.map(([titulo, html]) => `<details class="topico"><summary>${titulo}</summary><div>${html}</div></details>`).join('');

export const ajudaCadastro = () => lista(CADASTRO);
export const ajudaCompleta = () => `
  <h2 class="grupo">Cadastrar o treino</h2>${lista(CADASTRO)}
  <h2 class="grupo">Treinar e evoluir</h2>${lista(TREINO)}
  <h2 class="grupo">Avaliação física</h2>${lista(AVALIACAO)}
  <h2 class="grupo">Sua conta</h2>${lista(CONTA)}`;
