// Notificação do treino no Chrome de verdade: npm run test:tela-bloqueio
// O toque no botão "Concluir" é simulado dentro do sw.js; o aviso na tela de bloqueio só dá para ver em um celular.
import {abrirApp} from './navegador.mjs';
const PORTA=Number(process.env.PORTA)||5690;
const {dorme,erros,cmd,recarrega,js,foto,ok,clic,aba,texto,fechar}=await abrirApp(PORTA);
const naVez=acao=>clic(`[data-acao=${acao}]`);
const avisos=()=>js(`const r=await navigator.serviceWorker.ready;return (await r.getNotifications()).map(n=>({titulo:n.title,corpo:n.body,botoes:n.actions.length}))`);
const ate=async f=>{for(let i=0;i<60;i++){if(await f())return true;await dorme(100)}return false};
const titulo=t=>ate(async()=>{const a=await avisos();return a.length===(t?1:0)&&(!t||a[0].titulo===t)});
const feitos=()=>js(`return Object.values(JSON.parse(localStorage.getItem('meu-treino-andamento'))?.situacao??{}).filter(s=>s==='feito').length`);
// Roda dentro do sw.js, como o toque no botão da notificação faz.
// O Chrome tem service workers próprios (o endereço separa o do app) e desliga e religa o sw.js quando quer: se o contexto morrer antes de responder, tenta de novo.
async function concluirNoAviso(){
 for(let i=0;i<8;i++){
  const sw=(await(await fetch(`http://127.0.0.1:${PORTA+2}/json`)).json()).find(t=>t.type==='service_worker'&&t.url.endsWith('/sw.js')&&t.url.startsWith('http:'));
  if(sw){
   const ws=new WebSocket(sw.webSocketDebuggerUrl);
   const r=await new Promise(o=>{setTimeout(o,1500);ws.onclose=ws.onerror=()=>o();ws.onmessage=m=>o(JSON.parse(m.data));
    ws.onopen=()=>ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{awaitPromise:true,returnByValue:true,expression:`(async()=>{const [n]=await self.registration.getNotifications();if(typeof concluirPeloAviso!=='function'||!n)return 'cedo: '+typeof concluirPeloAviso+' '+!!n;await concluirPeloAviso(n.data);return 'ok'})()`}}))});
   ws.close();if(r?.result?.result?.value==='ok')return;
   if(process.env.DETALHE)console.log('   tentativa',i,JSON.stringify(r)?.slice(0,300));
  }else{if(process.env.DETALHE)console.log('   sem sw ligado');await js(`(await navigator.serviceWorker.ready).active.postMessage('acorda')`).catch(()=>{})}
  await dorme(300);
 }
 throw Error('não consegui falar com o sw.js');
}
try{
 await cmd('Emulation.setDeviceMetricsOverride',{width:393,height:852,deviceScaleFactor:1.5,mobile:true});
 await js(`const L=await import('./js/logica.js');const e=L.estadoInicial();
  L.adicionarExercicio(e,'A',{nome:'Supino <b>x</b>',series:'3',repeticoes:'10',carga:'20'});L.adicionarExercicio(e,'A',{nome:'Rosca',series:'3',repeticoes:'12',carga:'14'});L.adicionarExercicio(e,'A',{nome:'Prancha',series:'3',repeticoes:'40s',carga:''});
  localStorage.setItem('meu-treino-dados',JSON.stringify(e))`);
 await recarrega(500);
 await aba('treinos');await naVez('iniciar-treino');await dorme(500);ok('desligado de fábrica: nenhum aviso',(await avisos()).length===0);
 await cmd('Browser.setPermission',{permission:{name:'notifications'},setting:'denied'});
 await aba('dados');await naVez('ligar-bloqueio');await dorme(300);ok('explica quando o celular não deixa',await js(`return document.querySelector('#aviso').innerText.includes('Libere as notificações')`));await naVez('aviso-nao');
 await cmd('Browser.setPermission',{permission:{name:'notifications'},setting:'granted'});
 await naVez('ligar-bloqueio');ok('ligar mostra o exercício atual',await titulo('Supino <b>x</b>'));
 const [a]=await avisos();ok('com séries, carga e o próximo',a.corpo==='3 × 10, 20 kg\nPróximo: Rosca'&&a.botoes===1);
 ok('Conta mostra que está ligada',(await texto()).includes('Está ligada'));await js(`document.querySelector('[data-acao=desligar-bloqueio]').scrollIntoView({block:'center'})`);await foto('t6-conta');
 await aba('treinos');await js(`const i=document.querySelector('[data-carga]');i.value='22';i.dispatchEvent(new Event('change',{bubbles:true}))`);
 ok('carga mudada hoje aparece',await ate(async()=>(await avisos())[0]?.corpo.startsWith('3 × 10, 22 kg')));
 await concluirNoAviso();ok('concluir na notificação avança',await titulo('Rosca'));ok('e marca no app',await ate(async()=>await feitos()===1));ok('a tela acompanha',(await texto()).includes('1 de 3 exercícios concluídos'));
 // App fechado (a página vira um arquivo qualquer do mesmo endereço, para o sw.js poder acordar): a notificação continua sozinha e o app recebe ao abrir.
 const {frameTree}=await cmd('Page.getFrameTree');const url=frameTree.frame.url;
 await cmd('Page.navigate',{url:url.split('#')[0]+'js/config.js'});await dorme(500);await concluirNoAviso();
 await cmd('Page.navigate',{url});await ate(async()=>js(`return !!document.querySelector('#conteudo')?.children.length`).catch(()=>false));
 ok('com o app fechado, recebe ao abrir',await ate(async()=>await feitos()===2));ok('e segue no próximo',await titulo('Prancha'));
 await js(`document.querySelector('#abertura')?.click()`);await dorme(300);
 await js(`document.querySelectorAll('[data-acao=refazer-exercicio]')[0].click()`);ok('desfazer volta o aviso',await titulo('Supino <b>x</b>'));
 await naVez('concluir-exercicio');await naVez('concluir-exercicio');ok('tudo feito pede para concluir',await titulo('Treino A: tudo feito'));
 await naVez('concluir-treino');ok('treino concluído tira o aviso',await titulo(null));
 await js(`document.querySelector('#modal [data-acao=fechar-modal]')?.click();document.querySelector('#aviso [data-acao=aviso-nao]')?.click()`);
 await naVez('iniciar-treino');await titulo('Supino <b>x</b>');await aba('dados');await naVez('desligar-bloqueio');ok('desligar tira o aviso',await titulo(null));
 ok('não sobra recado guardado',await js(`return (await(await caches.open('treino-bloqueio')).keys()).length===0`));
 const outros=erros.filter(e=>!/favicon\.ico/.test(e)); // a página que imita o app fechado não tem ícone
 console.log('erros inesperados:',outros);if(outros.length)process.exitCode=1;
}catch(e){console.log('FALHA',e);if(process.env.DETALHE)console.log(await js(`return {url:location.href,tela:document.body?.innerText.slice(0,300),and:localStorage.getItem('meu-treino-andamento'),avisos:(await (await navigator.serviceWorker.getRegistration())?.getNotifications())?.map(n=>n.title),recados:(await (await caches.open('treino-bloqueio')).keys()).map(k=>k.url)}`).catch(String),erros);process.exitCode=1}finally{fechar()}
