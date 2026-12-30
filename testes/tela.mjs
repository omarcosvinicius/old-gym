// Teste de telas no Chrome (Windows), com a nuvem simulada: npm run test:tela
// Grava as imagens das telas em previa/ (fora do Git).
import {readFileSync} from 'node:fs';
import {abrirApp} from './navegador.mjs';
const {inicio,srv,dorme,erros,cmd,recarrega,js,foto,ok,clic,aba,texto,fechar}=await abrirApp(5390,{logado:false});
const add=async nome=>{await aba('treinos');await clic('[data-acao=novo-exercicio]');await js(`const f=document.querySelector('#form-ex');f.elements.nome.value=${JSON.stringify(nome)};f.querySelector('[data-campo=series]').value='3';f.requestSubmit()`)};
const espera=async(f,ms=9000)=>{for(const t=Date.now();Date.now()-t<ms;await dorme(80))if(await f())return true;return false};
const modal=()=>js(`const m=document.querySelector('#modal');return m.hidden?'':m.innerText`);
const envia=o=>js(`const f=document.querySelector('#form-conta');for(const [k,v] of Object.entries(${JSON.stringify(o)}))f.elements[k].value=v;f.requestSubmit()`);
const abre=async(botao,o)=>{await aba('dados');await clic(`#conteudo [data-acao=${botao}]`);await envia(o)};
const sim=()=>js(`document.querySelector('#aviso [data-acao=aviso-sim]').click()`),aviso=()=>js(`const a=document.querySelector('#aviso');return a.hidden?'':a.innerText`);
const bruto=()=>JSON.stringify([srv.tabela,srv.pedidos,srv.contas]);
const E='eu@teste.invalid',P='cavalo bateria grampo',P2='janela azul no telhado';
const salvo=()=>espera(async()=>(await texto()).includes('Tudo salvo'));
try{
 ok('primeira tela é a de entrar',inicio.includes('Entrar')&&inicio.includes('Primeiro acesso')&&!inicio.includes('sem conta')&&!inicio.includes('Dados neste aparelho')&&inicio.includes('versão '+JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version));
 await cmd('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:1.5,mobile:true});
 await dorme(500);await js(`const L=await import('./js/logica.js');const e=L.estadoInicial();
  L.definirFoco(e,'A','Peito, ombro e tríceps');for(const x of [['Supino reto','4','8-12','22 kg cada lado','Descer devagar, banco na posição 3'],['Desenvolvimento com halteres','3','10','16 kg',''],['Tríceps corda','4','12','','']])L.adicionarExercicio(e,'A',{nome:x[0],series:x[1],repeticoes:x[2],carga:x[3],obs:x[4]});
  [[1,'A'],[2,'B'],[4,'C'],[7,'A'],[8,'B'],[10,'C'],[14,'A'],[15,'B'],[17,'C'],[21,'A'],[22,'B'],[26,'A']].forEach(([d,t])=>L.marcarDia(e,'2026-12-'+String(d).padStart(2,'0'),t));
  const b={subescapular:12,tricipital:10,abdominal:18,suprailiaca:14,torax:101};L.salvarAvaliacao(e,{...b,data:'2026-09-01',peso:'82,4',cintura:90});L.salvarAvaliacao(e,{...b,data:'2026-12-01',peso:80,cintura:'87,5',abdominal:15});
  localStorage.setItem('meu-treino-dados',JSON.stringify(e))`);
 // Quem usava sem conta (até a 2.0.0) também precisa entrar, e não perde os treinos.
 const fechado=()=>js(`return document.querySelector('#abas').hidden&&!document.querySelector('.letras')&&!!document.querySelector('#conteudo [data-acao=entrar]')`);
 await js(`localStorage.setItem('meu-treino-offline','sim');location.hash='treinos'`);await recarrega(900);
 ok('sem conta não abre, nem com a escolha antiga',await fechado());for(const a of ['treinos','calendario','avaliacoes','dados']){await aba(a);ok('sem conta não abre: '+a,await fechado())}
 ok('treinos antigos: avisa e oferece backup',(await texto()).includes('vão para a sua conta')&&await js(`return !!document.querySelector('#conteudo [data-acao=exportar]')`));await foto('t-inicio-com-dados');
 await abre('primeiro-acesso',{email:E,provisoria:'certa',nova:P,repetida:'outra'});ok('confere repetida',await espera(async()=>(await modal()).includes('diferentes')));await foto('t-primeiro');
 await envia({repetida:P});ok('mostra o codigo',await espera(async()=>(await modal()).includes('Guarde este')));await foto('t-codigo');
 const codigo=await js(`return document.querySelector('.codigo').textContent`);await clic('[data-acao=codigo-guardado]');await foto('t-confirmar');await clic('[data-acao=aviso-nao]');ok('cancelar mantém o código na tela',(await modal()).includes(codigo));await clic('[data-acao=codigo-guardado]');await sim();
 ok('salvo na nuvem',await salvo());await foto('t-conta');
 await aba('treinos');ok('os treinos de antes da conta continuam',(await texto()).includes('Supino'));await foto('t-treinos');
 ok('sem rolagem lateral',await js(`return document.documentElement.scrollWidth<=innerWidth`));
 await clic('[data-id=B]');ok('ficha vazia não oferece iniciar',await js(`return !document.querySelector('[data-acao=iniciar-treino]')`));await foto('t-treino-b');await aba('calendario');await foto('t-calendario');ok('resumo do mês aparece',(await texto()).includes('Esta semana'));await clic('[data-acao=meta]');await foto('t-meta');await js(`const f=document.querySelector('#form-meta');f.meta.value='5';f.requestSubmit()`);ok('meta muda na hora',(await texto()).includes('Meta: 5'));await clic('.dia.feito');await foto('t-dia');await clic('[data-acao=fechar-modal]');
 await aba('avaliacoes');await foto('t-avaliacoes');ok('resultado da avaliação no topo',(await texto()).includes('você perdeu 0,6 kg de gordura e 1,8 kg de massa magra'));await clic('.avaliacao');ok('avaliação explica o resultado',(await texto()).includes('maior parte do que saiu foi massa magra')&&(await texto()).includes('cintura −2,5 cm'));await foto('t-avaliacao');ok('avaliação diz de onde veio o % de gordura',(await texto()).includes('calculado pelas 4 dobras (protocolo de Faulkner)'));await js(`[...document.querySelectorAll('#conteudo p')].find(p=>p.textContent.startsWith('% de gordura')).scrollIntoView({block:'center'})`);await dorme(80);await foto('t-avaliacao-origem');await js(`window.scrollTo(0,0)`);await clic('[data-acao=editar-avaliacao]');await foto('t-form-av');await js(`const f=document.querySelector('#form-av');f.peso.value='abc';f.requestSubmit()`);ok('valor inválido avisa na janela',(await modal()).includes('Valor inválido em "Peso"'));await clic('[data-acao=fechar-modal]');
 await add('Rosca <b>x</b>');ok('HTML aparece como texto',(await texto()).toLowerCase().includes('<b>x</b>'));await salvo();
 await salvo();ok('NADA legivel no servidor',!['Supino','Rosca','treinos',P,codigo].some(x=>bruto().includes(x))&&srv.tabela.u1.dados.c.length>1000);
 let rev=srv.tabela.u1.revisao;await add('Remada');ok('envio automatico',await espera(()=>srv.tabela.u1.revisao>rev));
 srv.fora=true;await add('Offline');await aba('dados');ok('sem rede avisa',await espera(async()=>(await texto()).includes('salvos neste aparelho')));
 rev=srv.tabela.u1.revisao;srv.fora=false;await js(`window.dispatchEvent(new Event('online'))`);ok('envia ao voltar',await espera(()=>srv.tabela.u1.revisao>rev)&&await salvo());
 await recarrega(700);await aba('dados');ok('reabre logado e com a chave',await salvo());
 srv.fora=true;await recarrega(700);await aba('treinos');ok('sem internet, quem entrou continua usando',(await texto()).includes('Supino'));srv.fora=false;await js(`window.dispatchEvent(new Event('online'))`);await aba('dados');await salvo();
 await js(`navigator.canShare=undefined;const o=URL.createObjectURL;URL.createObjectURL=b=>{window.bk=b;return o(b)}`);await clic('[data-acao=exportar]');
 ok('backup exportado',await espera(()=>js(`return !!window.bk`)));const bk=await js(`return await window.bk.text()`);ok('backup criptografado',bk.includes('cifrado')&&!bk.includes('Supino'));
 await abre('trocar-senha',{atual:P,nova:P2,repetida:P2});ok('troca a senha',await espera(async()=>(await modal())===''&&(await aviso()).includes('Senha trocada')));await clic('[data-acao=aviso-nao]');ok('segue sincronizando',await salvo());
 srv.tabela.u1={...srv.tabela.u1,revisao:srv.tabela.u1.revisao+5};srv.fora=true;await add('Local');await dorme(200);srv.fora=false;ok('conflito pergunta',await espera(async()=>(await modal()).includes('Qual cópia')));await foto('t-conflito');
 await clic('[data-acao=conflito][data-id=aparelho]');await aba('dados');ok('conflito resolvido',await salvo());
 await clic('[data-acao=sair]');ok('sair pede confirmação',await espera(async()=>(await aviso()).includes('Sair da conta?')));await sim();await dorme(500);ok('sair limpa tudo',(await js(`return Object.keys(localStorage).join()`))===''&&await js(`return await new Promise(o=>{const a=indexedDB.open('meu-treino',1);a.onsuccess=()=>{const g=a.result.transaction('cofre').objectStore('cofre').count();g.onsuccess=()=>{a.result.close();o(g.result===0)}}})`));
 ok('sair volta para a tela inicial, sem as abas',await fechado()&&(await texto()).includes('Primeiro acesso'));await foto('t-inicio');
 await clic('[data-acao=instalar]');await clic('#modal [data-id=ios]');ok('instalar: passos do iPhone',(await modal()).includes('Safari')&&!(await modal()).includes('Chrome'));await foto('t-instalar-ios');await clic('#modal [data-id=android]');ok('instalar: passos do Android',(await modal()).includes('Chrome')&&!(await modal()).includes('Safari'));await foto('t-instalar-android');await clic('[data-acao=fechar-modal]');
 await abre('entrar',{email:E,senha:P});ok('senha antiga nao entra',await espera(async()=>(await modal()).includes('incorretos')));
 await envia({senha:P2});ok('aparelho novo entra',await espera(async()=>(await modal())===''));ok('sincroniza',await salvo());await aba('treinos');ok('recebe tudo',(await texto()).includes('Local'));
 await aba('dados');
 const importa=()=>js(`const d=new DataTransfer();d.items.add(new File([${JSON.stringify(bk)}],'b.json'));const i=document.querySelector('#importar');i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}))`);
 await importa();await dorme(200);await envia({segredo:'errada errada'});ok('backup recusa senha errada',await espera(async()=>(await modal()).includes('não abre')));
 await envia({segredo:codigo});ok('backup abre com o codigo',await espera(async()=>(await modal())===''&&(await aviso()).includes('Importar este backup?')));await sim();await dorme(100);ok('avisa que importou',(await aviso()).includes('Backup importado'));await clic('[data-acao=aviso-nao]');await aba('treinos');ok('backup restaurado',(await js(`return localStorage.getItem('meu-treino-dados')`)).includes('Offline')&&!(await texto()).includes('Local')&&(await texto()).includes('Supino'));
 // Acesso recusado pela nuvem (ex.: conta excluída): fecha na hora, mas guarda os dados e não interrompe treino.
 await aba('dados');await salvo();await aba('treinos');srv.tokens={};srv.renovacoes={};await js(`window.dispatchEvent(new Event('online'))`);
 ok('acesso recusado fecha o app',await espera(fechado)&&(await texto()).includes('Entre de novo')&&(await js(`return localStorage.getItem('meu-treino-dados')`)).includes('Supino'));await foto('t-expirou');
 await clic('#conteudo [data-acao=entrar]');await clic('#form-conta [data-acao=primeiro-acesso]');await envia({email:'amigo@teste.invalid',provisoria:'certa',nova:P,repetida:P});ok('outra conta não abre os dados daqui',await espera(async()=>(await modal()).includes('dados de outra conta')));await clic('[data-acao=fechar-modal]');
 ok('dá para sair e apagar pela tela de entrar',await fechado()&&await js(`return !!document.querySelector('#conteudo [data-acao=sair]')`));
 await js(`const L=await import('./js/logica.js');localStorage.setItem('meu-treino-andamento',JSON.stringify(L.iniciarAndamento('A',L.dataISO(new Date()))))`);await recarrega(700);ok('treino em andamento não é interrompido',!await fechado()&&(await texto()).includes('Supino'));
 await clic('[data-acao=cancelar-treino]');await sim();await dorme(200);ok('depois do treino, pede para entrar',await fechado());
 await clic('#conteudo [data-acao=entrar]');await envia({email:E,senha:P2});ok('entra de novo sem perder nada',await espera(async()=>(await modal())==='')&&await salvo());await aba('treinos');ok('dados no lugar',(await texto()).includes('Supino'));
 // Excluir a conta: cancela, erra a senha e depois exclui de verdade.
 const amigoAntes=JSON.stringify(srv.contas['amigo@teste.invalid']);await aba('dados');await js(`document.querySelector('[data-acao=excluir-conta]').scrollIntoView({block:'center'})`);await dorme(80);await foto('t-conta-fim');
 await clic('[data-acao=excluir-conta]');ok('excluir explica e oferece backup',(await modal()).includes('Não dá para desfazer')&&await js(`return !!document.querySelector('#modal [data-acao=exportar]')`));await foto('t-excluir');await clic('[data-acao=fechar-modal]');ok('fechar não exclui',!!srv.tabela.u1);
 await clic('[data-acao=excluir-conta]');await envia({senha:'senha errada qualquer'});ok('senha errada não exclui',await espera(async()=>(await modal()).includes('Nada foi apagado'))&&!!srv.tabela.u1&&!!srv.contas[E]);
 await envia({senha:P2});ok('excluiu e avisou',await espera(async()=>(await aviso()).includes('Conta excluída')));await foto('t-excluida');await clic('[data-acao=aviso-nao]');
 ok('sumiu do servidor',!srv.tabela.u1&&!srv.contas[E]&&JSON.stringify(srv.contas['amigo@teste.invalid'])===amigoAntes);
 ok('sumiu do aparelho',await fechado()&&(await js(`return Object.keys(localStorage).join()`))===''&&await js(`return await new Promise(o=>{const a=indexedDB.open('meu-treino',1);a.onsuccess=()=>{const g=a.result.transaction('cofre').objectStore('cofre').count();g.onsuccess=()=>{a.result.close();o(g.result===0)}}})`));
 await abre('entrar',{email:E,senha:P2});ok('conta excluída não entra mais',await espera(async()=>(await modal()).includes('incorretos')));await clic('[data-acao=fechar-modal]');
 ok('CSP bloqueia outro site',await js(`try{await fetch('http://localhost:5392/json');return false}catch{return true}`));
 const alvoTab=await js(`return [...document.querySelectorAll('button')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<43).map(b=>b.outerHTML.slice(0,60))`);ok('botoes com tamanho de dedo '+alvoTab,!alvoTab.length);
 console.log('erros inesperados:',erros.filter(e=>!/status of 40[01]|EMPTY_RESPONSE|5392\/json|Content Security Policy/.test(e)));
}finally{fechar()}
