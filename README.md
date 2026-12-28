# Old Academy

App pessoal de academia (web app instalável no celular).

- **Treinos:** fichas de A a F, com exercício, séries, repetições, carga (opcional) e observação.
- **Modo treino:** marca cada série, conta o descanso, mantém a tela ligada e, ao concluir, marca o dia no calendário.
- **Cargas:** cada treino concluído guarda a carga usada, com gráfico por exercício.
- **Calendário:** toque no dia e marque o treino feito; o mês mostra quantos de cada.
- **Avaliações:** composição corporal (dobras pelo protocolo de Faulkner, com % de gordura editável) e perimetria, com comparação com a avaliação anterior e gráfico de evolução.
- **Conta:** com login, os dados são sincronizados com a nuvem (Supabase). Sem internet, o app funciona normalmente e envia depois.
- **Backup:** exportar e importar um arquivo `.json`, criptografado quando há conta.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| `index.html` | página |
| `manifest.webmanifest` | nome e ícones do app instalado |
| `css/estilo.css` | visual |
| `icones/` | ícones do app |
| `js/app.js` | telas e botões |
| `js/abertura.js` e `css/abertura.css` | tela de abertura (5 segundos, toque para pular) |
| `js/logica.js` | regras e cálculos |
| `js/descanso.js` | contagem do descanso, avisos e tela ligada |
| `js/grafico.js` | gráfico de linha em SVG |
| `js/nuvem.js` | login e sincronização |
| `js/cripto.js` | criptografia de ponta a ponta |
| `js/conta.js` | entrar, primeiro acesso, troca de senha e código de recuperação |
| `js/config.js` | endereço do projeto no Supabase e chave pública |
| `sw.js` | guarda o app para funcionar sem internet |
| `supabase/1-banco.sql` | cria a tabela e as regras de acesso |
| `supabase/2-teste-seguranca.sql` | confere que uma pessoa não acessa os dados de outra |
| `supabase/3-senha-esquecida.sql` | cria uma senha provisória sem apagar os dados |
| `testes/` | testes: `npm test` (regras, nuvem e criptografia) e `npm run test:tela` `npm run test:tela-treino` e `npm run test:tela-abertura` (telas no Chrome) |

`index.html`, `sw.js` e `manifest.webmanifest` ficam na raiz: o GitHub Pages abre o app por ela, e o `sw.js` só controla a pasta em que está.

## Ver em tamanho de celular

`npm run celular` abre o app em uma janela do tamanho de um celular (Chrome no Windows), com nuvem simulada e dados de exemplo. Alterou o código? Salve e aperte F5. Ao fechar a janela, os dados do teste são apagados.

## Segurança

- **Criptografia de ponta a ponta:** os dados são criptografados no aparelho (AES-256-GCM) antes de ir para a nuvem. O servidor só guarda conteúdo ilegível e nunca recebe a senha da pessoa (PBKDF2, 600 mil repetições, separa a senha de login da chave dos dados).
- **Sem a senha e sem o código de recuperação, ninguém recupera os dados**, nem o dono do projeto.
- No aparelho, os dados ficam sem criptografia própria: quem protege é o bloqueio de tela do celular.
- O servidor ainda sabe o e-mail, os horários de uso e o tamanho aproximado dos dados.
- Cada pessoa só lê e altera a própria linha no banco (Row Level Security); quem não fez login não acessa nada.
- A chave em `js/config.js` é a **publicável**, feita para ficar visível. A chave secreta e senhas nunca entram neste repositório.
- Sem bibliotecas de terceiros, e a página só pode se comunicar com este site e com o Supabase.
- Não há cadastro aberto: as contas são criadas pelo dono do projeto.

## Instalar no celular

- **Android:** abra o endereço no Chrome → menu ⋮ → **Adicionar à tela inicial** → **Instalar**.
- **iPhone:** abra no Safari → **Compartilhar** → **Adicionar à Tela de Início**.
