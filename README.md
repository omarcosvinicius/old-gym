<p align="center"><img src="icones/emblema.webp" width="240" alt="Old Gym"></p>

<h1 align="center">Old Gym</h1>

<p align="center">Seu caderno de treino no celular: fichas, cargas, calendário e avaliação física.<br>
Funciona sem internet, sem anúncios e com os dados criptografados.</p>

<p align="center"><strong>Versão 3.2.0</strong> · Android, iPhone e computador<br>
<a href="https://omarcosvinicius.github.io/old-gym/"><strong>Abrir o app</strong></a></p>

## Telas

<p align="center">
<img src="docs/telas/treinos.webp" width="200" alt="Ficha do treino A com exercícios e cargas">
<img src="docs/telas/treinando.webp" width="200" alt="Treino em andamento, com um exercício concluído">
<img src="docs/telas/calendario.webp" width="200" alt="Calendário do mês com resumo e meta semanal">
<img src="docs/telas/avaliacao.webp" width="200" alt="Resultado da avaliação física">
</p>
<p align="center">
<img src="docs/telas/inicio.webp" width="200" alt="Tela inicial: entrar ou fazer o primeiro acesso">
<img src="docs/telas/instalar.webp" width="200" alt="Passo a passo para instalar no celular">
</p>

As imagens usam dados inventados.

## O que o app faz

- **Fichas de treino:** até 6 treinos (A a F), com séries iguais ou em grupos, carga total, por lado ou por halter, drop-set, cluster, isometria, tempo e bi-set.
- **Modo treino:** um toque conclui o exercício. Dá para pular, mudar repetições e carga só naquele dia e contar o descanso, com a tela sempre ligada.
- **Evolução:** compara cada grupo de séries com o treino anterior, em carga e repetições, com gráfico por exercício.
- **Dicas de treino:** avisa quando dá para evoluir, segurar a carga ou variar, só com contas feitas no aparelho, sem IA. Dá para desligar.
- **Tela de bloqueio (opcional):** notificação com o exercício atual e o próximo.
- **Ajuda no app:** exemplos de como cadastrar cada tipo de treino.
- **Calendário com resumo:** mostra os treinos do mês, a sua meta semanal e uma mensagem sobre o seu rendimento.
- **Avaliação física:** calcula o % de gordura (protocolo de Faulkner), compara com a avaliação anterior e explica o que mudou.
- **Só para pessoas cadastradas:** é preciso entrar com e-mail e senha. Depois disso, tudo continua funcionando sem internet e sincroniza quando ela volta.
- **Backup:** exporta e importa um arquivo criptografado.

As contas são criadas pelo desenvolvedor, que envia uma senha provisória para o primeiro acesso.

## Instalar no celular

O app também mostra este passo a passo, no botão **Instalar no celular**.

- **iPhone:** abra o endereço no Safari → **Compartilhar** → **Adicionar à Tela de Início** → **Adicionar**.
- **Android:** abra o endereço no Chrome → menu **⋮** → **Adicionar à tela inicial** ou **Instalar app** → **Instalar**.

## Segurança

- **Criptografia de ponta a ponta:** os dados são criptografados no aparelho (AES-256-GCM) antes de ir para a nuvem. O servidor só guarda conteúdo ilegível e nunca recebe a senha da pessoa (PBKDF2, 600 mil repetições, separa a senha de login da chave dos dados).
- **Sem a senha e sem o código de recuperação, ninguém recupera os dados**, nem o dono do projeto.
- No aparelho, os dados ficam sem criptografia própria: quem protege é o bloqueio de tela do celular.
- O servidor ainda sabe o e-mail, os horários de uso e o tamanho aproximado dos dados.
- Cada pessoa só lê e altera a própria linha no banco (Row Level Security); quem não fez login não acessa nada.
- A chave em `js/config.js` é a **publicável**, feita para ficar visível. A chave secreta e senhas nunca entram neste repositório.
- Sem bibliotecas de terceiros, e a página só pode se comunicar com este site e com o Supabase.
- Cada pessoa pode excluir a própria conta pelo app: digita a senha, e o servidor apaga o login e os dados na hora.
- Não há cadastro aberto: as contas são criadas pelo dono do projeto.

## Versões

- **3.5.0** (dezembro de 2026): a pessoa escolhe o primeiro corpo do avatar, e as avaliações seguintes mudam o desenho a partir dele. Atualize todos os aparelhos: a versão antiga não abre os dados novos.
- **3.4.0** (dezembro de 2026): avatar de corpo inteiro, que acompanha a última avaliação, com sunga ou bermuda em 8 cores e o nome do app na bermuda; cor da regata à escolha. Atualize todos os aparelhos: a versão antiga não abre os dados novos.
- **3.3.1** (dezembro de 2026): a carga digitada durante o treino é guardada na hora e não se perde quando o app está aberto duas vezes no celular; no fim, o app pergunta se a ficha muda também quando a carga foi menor.
- **3.3.0** (dezembro de 2026): avatar opcional na aba Avaliações, montado no aparelho, com rosto, cabelo, barba e cores à escolha.
- **3.2.0** (dezembro de 2026): dicas de treino calculadas no aparelho, que dá para desligar, e exclusão da própria conta.
- **3.1.2** (dezembro de 2026): a avaliação mostra se o % de gordura foi calculado ou digitado, e a Ajuda explica o protocolo usado.
- **3.1.1** (dezembro de 2026): a Ajuda explica como ver o exercício também no smartwatch.
- **3.1.0** (dezembro de 2026): exercício atual e próximo na tela de bloqueio, com botão para concluir. Opcional, na aba Conta.
- **3.0.0** (dezembro de 2026): novo padrão de séries, repetições e cargas, com conversão das fichas antigas; evolução por grupo de séries, ajuste só do dia e página de ajuda. Atualize todos os aparelhos: a versão antiga não abre os dados novos.
- **2.2.0** (dezembro de 2026): o app passa a se chamar **Old Gym** (antes, Old Academy), com letreiro e endereço novos. Contas, treinos e backups continuam os mesmos.
- **2.1.0** (dezembro de 2026): o app passa a ser só para quem tem e-mail e senha cadastrados. Quem usava sem conta não perde nada: os treinos vão para a conta ao entrar.
- **2.0.0** (dezembro de 2026): visual dourado novo, tela inicial, guia de instalação, conclusão por exercício, pular exercício, meta semanal, resumo do mês e resultado da avaliação.
- **1.0.0** (dezembro de 2026): fichas, modo treino, calendário, avaliações, gráficos, conta com criptografia e tela de abertura.

## Para desenvolvedores

### Arquivos

| Arquivo | O que é |
| --- | --- |
| `index.html` | página |
| `manifest.webmanifest` | nome e ícones do app instalado |
| `css/estilo.css` | visual |
| `icones/` | ícones do app |
| `js/app.js` | telas e botões |
| `js/abertura.js` e `css/abertura.css` | tela de abertura (5 segundos, toque para pular) |
| `js/logica.js` | regras e cálculos |
| `js/series.js` | séries, repetições e cargas: leitura, conversão e comparação |
| `js/bloqueio.js` | exercício atual e próximo na tela de bloqueio |
| `js/ajuda.js` | textos da ajuda |
| `js/resumo.js` | resumos do mês e da avaliação, calculados no aparelho |
| `js/frases.js` | frases dos resumos (para trocar ou acrescentar) |
| `js/descanso.js` | contagem do descanso, avisos e tela ligada |
| `js/dicas.js` | dicas de treino, calculadas no aparelho |
| `js/avatar.js` | avatar: opções e montagem do desenho no aparelho |
| `js/avatar-partes.js` e `icones/avatar/` | partes do desenho e a posição de cada uma |
| `js/corpo.js` e `icones/corpo/` | corpo do avatar: sugestão, mudança pelas avaliações e imagens |
| `js/grafico.js` | gráfico de linha em SVG |
| `js/nuvem.js` | login e sincronização |
| `js/cripto.js` | criptografia de ponta a ponta |
| `js/conta.js` | entrar, primeiro acesso, troca de senha e código de recuperação |
| `js/config.js` | endereço do projeto no Supabase e chave pública |
| `sw.js` | guarda o app para funcionar sem internet |
| `supabase/1-banco.sql` | cria a tabela e as regras de acesso |
| `supabase/2-teste-seguranca.sql` | confere que uma pessoa não acessa os dados de outra |
| `supabase/3-senha-esquecida.sql` | cria uma senha provisória sem apagar os dados |
| `supabase/4-excluir-conta.sql` | deixa cada pessoa excluir a própria conta |
| `docs/telas/` | imagens deste README |
| `testes/` | testes: `npm test` (regras, nuvem e criptografia) e `npm run test:tela`, `npm run test:tela-treino`, `npm run test:tela-avatar` e `npm run test:tela-abertura` (telas no Chrome) |

`index.html`, `sw.js` e `manifest.webmanifest` ficam na raiz: o GitHub Pages abre o app por ela, e o `sw.js` só controla a pasta em que está.

### Ver em tamanho de celular

`npm run celular` abre o app em uma janela do tamanho de um celular (Chrome no Windows), com nuvem simulada e dados de exemplo. Alterou o código? Salve e aperte F5. Ao fechar a janela, os dados do teste são apagados.

## Licença

**Todos os direitos reservados.** O código está público só para consulta: não é permitido copiar, modificar, distribuir ou usar em outros projetos sem autorização do autor. Veja o arquivo [LICENSE](LICENSE).

## Desenvolvedor

Criado e desenvolvido por **Marcos Vinícius Baeta de Mello**, criador do Old Gym.
GitHub: [@omarcosvinicius](https://github.com/omarcosvinicius)
