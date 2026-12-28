// Teste de telas do modo treino, dos treinos extras, das cargas e dos gráficos: npm run test:tela-treino
// Simula também um celular sem vibração e sem trava de tela, como os iPhones mais antigos.
import {abrirApp} from './navegador.mjs';
const {dorme,erros,cmd,recarrega,js,foto,ok,clic,aba,texto,fechar}=await abrirApp(5490);
const tela=(width,height=852)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1.5,mobile:true});
const cabe=()=>js(`return document.documentElement.scrollWidth<=innerWidth`);
const dados=()=>js(`return JSON.parse(localStorage.getItem('meu-treino-dados'))`);
const visivel=()=>js(`return !document.querySelector('#descanso').hidden`);
try{
 await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`window.vibrou=0;Object.defineProperty(navigator,'vibrate',{configurable:true,value:()=>{window.vibrou++}});`});
 await tela(393);await dorme(400);
 await js(`const L=await import('./js/logica.js');const e=L.estadoInicial();L.definirFoco(e,'A','Peito e tríceps');
  const s=L.adicionarExercicio(e,'A',{nome:'Supino reto',series:'2',repeticoes:'8-12',carga:'22 kg',obs:'Banco na posição 3'});L.adicionarExercicio(e,'A',{nome:'Prancha <b>x</b>'});
  s.historico=[{data:'2026-11-02',carga:'18 kg'},{data:'2026-11-20',carga:'20 kg'}];
  [['2026-06-01',86],['2026-09-01',82.4],['2026-12-01',80]].forEach(([data,peso])=>L.salvarAvaliacao(e,{data,peso,cintura:peso+8}));
  localStorage.setItem('meu-treino-dados',JSON.stringify(e))`);
 await recarrega(600);
 await clic('[data-acao=novo-treino]');ok('cria o treino D',(await dados()).treinos.length===4);
 for(let i=0;i<2;i++)await clic('[data-acao=novo-treino]');
 ok('para no treino F',await js(`return !document.querySelector('[data-acao=novo-treino]')&&document.querySelectorAll('.seg').length===6`));
 await tela(320,568);await dorme(150);ok('6 treinos cabem na tela pequena',await cabe());await foto('t2-seis-treinos');await tela(393);
 await clic('[data-acao=excluir-treino]');await dorme(200);ok('exclui o treino F',(await dados()).treinos.length===5);
 await clic('[data-acao=escolher-treino][data-id=A]');await foto('t2-ficha');
 await clic('[data-acao=iniciar-treino]');ok('abre o modo treino',(await texto()).includes('0 de 2'));
 ok('HTML do nome aparece como texto',(await texto()).toLowerCase().includes('<b>x</b>'));
 await js(`const i=document.querySelector('[data-carga]');i.value='24 kg';i.dispatchEvent(new Event('change',{bubbles:true}))`);
 await clic('[data-acao=fazer-serie]');ok('descanso começa',await visivel());await foto('t2-descanso');
 const seg=async()=>{const [m,x]=(await js(`return document.querySelector('#descanso-tempo').textContent`)).split(':').map(v=>parseInt(v,10));return m*60+x};
 const antes=await seg();await clic('[data-acao=mais-descanso]');await dorme(100);const depois=await seg();
 ok(`+15 s soma ao tempo (${antes} s para ${depois} s)`,antes>=50&&antes<=60&&depois-antes>=13&&depois-antes<=15);
 await recarrega(600);ok('fechar e abrir mantém o treino e o descanso',(await texto()).includes('Concluir série 2 de 2')&&await visivel());
 await js(`const a=JSON.parse(localStorage.getItem('meu-treino-andamento'));a.fim=Date.now()+6000;localStorage.setItem('meu-treino-andamento',JSON.stringify(a))`);
 await recarrega();for(let i=0;i<90&&!await js(`return document.querySelector('#descanso').classList.contains('acabou')`);i++)await dorme(100);ok('avisa no fim do descanso',await js(`return window.vibrou===1&&document.querySelector('#descanso').classList.contains('acabou')`));await foto('t2-acabou');
 await tela(320,568);await dorme(150);ok('modo treino cabe na tela pequena',await cabe());await tela(393);
 await clic('[data-acao=ver-ficha]');ok('ficha mostra "Continuar"',(await texto()).includes('Continuar treino A'));await clic('[data-acao=continuar-treino]');
 await clic('[data-acao=fazer-serie]');await clic('[data-acao=desfazer-serie]');ok('desfazer volta a série',(await texto()).includes('Concluir série 2 de 2'));
 await clic('[data-acao=fazer-serie]');await clic('[data-acao=fazer-serie]');ok('último exercício não abre descanso',!await visivel()&&(await texto()).includes('2 de 2'));await foto('t2-completo');
 await clic('[data-acao=concluir-treino]');await dorme(300);
 const d=await dados(),hoje=await js(`return (await import('./js/logica.js')).dataISO(new Date())`);
 ok('marca o dia no calendário',d.registros[hoje]==='A');ok('guarda a carga usada',d.treinos[0].exercicios[0].historico.at(-1).carga==='24 kg');
 ok('limpa o andamento',await js(`return localStorage.getItem('meu-treino-andamento')===null`));
 await clic('[data-acao=cargas]');ok('histórico com gráfico',await js(`return document.querySelectorAll('#modal [data-ponto]').length===3`));await foto('t2-cargas');await clic('[data-acao=fechar-modal]');
 await aba('avaliacoes');await foto('t2-evolucao');
 await js(`document.querySelector('[data-ponto]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);ok('tocar no ponto mostra o valor',(await texto()).includes('01/06/2026: 86 kg'));
 await js(`const s=document.querySelector('#medida');s.value='cintura';s.dispatchEvent(new Event('change',{bubbles:true}))`);ok('troca a medida',(await texto()).includes('88 cm'));
 await aba('calendario');ok('calendário mostra os treinos extras',await js(`return document.querySelectorAll('.bolinha').length===5`));await tela(320,568);await dorme(150);ok('calendário cabe na tela pequena',await cabe());await tela(393);
 // Aparelho sem os recursos opcionais
 await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(navigator,'vibrate',{configurable:true,value:undefined});Object.defineProperty(navigator,'wakeLock',{configurable:true,value:undefined});window.AudioContext=undefined;window.webkitAudioContext=undefined;`});
 await aba('treinos');await recarrega(600);await clic('[data-acao=iniciar-treino]');await clic('[data-acao=fazer-serie]');
 ok('funciona sem vibração, som e trava de tela',await visivel());await clic('[data-acao=pular-descanso]');ok('pular esconde o descanso',!await visivel());
 // Compartilhar o backup quando o toque "venceu"
 await aba('dados');await js(`window.n=0;navigator.canShare=()=>true;navigator.share=async()=>{if(!window.n++)throw new DOMException('x','NotAllowedError')}`);
 await clic('[data-acao=exportar]');await dorme(200);await clic('#guardar-backup');await dorme(200);ok('backup pede um toque novo',await js(`return window.n===2&&document.querySelector('#modal').hidden`));
 await aba('treinos');const baixos=await js(`return [...document.querySelectorAll('button,select,input')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<43).map(b=>b.outerHTML.slice(0,60))`);ok('botões com tamanho de dedo '+baixos,!baixos.length);
 console.log('erros inesperados:',erros);if(erros.length)process.exitCode=1;
}catch(e){console.log('FALHA',e);process.exitCode=1}finally{fechar()}
