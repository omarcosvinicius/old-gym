// Teste de telas do avatar: criar, editar, cancelar, remover, todas as opções, sem internet: npm run test:tela-avatar
import {abrirApp} from './navegador.mjs';
import {estadoExemplo} from './exemplo.mjs';
const {dorme,erros,cmd,recarrega,js,foto,ok,clic,aba,texto,fechar}=await abrirApp(5530);
const tela=(width,height=852)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1.5,mobile:true});
// Falha passageira do Chrome ao baixar uma parte: o app tenta de novo, e o teste das opções confere o desenho.
const reais=()=>erros.filter(e=>!/ERR_FAILED .*icones\/avatar/.test(e));
const cabe=()=>js(`return document.documentElement.scrollWidth<=innerWidth`);
const guardado=()=>js(`return JSON.parse(localStorage.getItem('meu-treino-dados')||'{}').avatar??null`);
const acao=a=>clic(`[data-acao=${a}]`);
// Espera a prévia do que foi pedido por último e devolve um resumo dos pontos do desenho.
const desenho=()=>js(`for(let i=0;i<200;i++){const c=document.querySelector('[data-avatar]');if(c?.dataset.pronto&&c.dataset.pronto===c.dataset.pedido){
  const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0,n=0;for(let k=0;k<d.length;k++){h=(h*31+d[k])|0;if(k%4===3&&d[k])n++}return {h,n}}await new Promise(o=>setTimeout(o,25))}return null`);
const escolher=(g,v)=>clic(`[data-acao=opcao-avatar][data-id=${g}][data-valor=${v}]`);
const categoria=c=>clic(`[data-acao=categoria-avatar][data-id=${c}]`);
try{
 await tela(393);
 await js(`localStorage.setItem('meu-treino-dados',${JSON.stringify(JSON.stringify(estadoExemplo()))})`);
 await recarrega(500);await aba('avaliacoes');
 ok('sem avatar: a aba continua igual, com o botão de criar',(await texto()).includes('Criar avatar')&&await js(`return !document.querySelector('[data-avatar]')`));await foto('av1-sem');
 ok('nada do avatar é baixado antes de criar',await js(`return !performance.getEntriesByType('resource').some(r=>r.name.includes('/icones/avatar/'))`));
 await acao('editar-avatar');const inicial=await desenho();ok('abre a edição com a prévia',inicial?.n>50000);await foto('av2-editar');
 // Todas as opções, uma a uma: cada escolha muda o desenho e marca o botão.
 const lista=await js(`const A=await import('./js/avatar.js');return Object.entries(A.CATEGORIAS).map(([c,[,gs]])=>[c,gs.map(g=>[g,Object.keys(A.OPCOES[g].itens)])])`);
 for(const [c,grupos] of lista){await categoria(c);for(const [g,itens] of grupos){const vistos=new Set();let marcou=true;if(g==='corCabelo')await escolher(...(c==='cabelo'?['cabelo','curto']:['barba','cheia']));
  for(const v of itens){await escolher(g,v);vistos.add((await desenho())?.h);marcou&&=await js(`const m=document.querySelectorAll('[data-acao=opcao-avatar][data-id=${g}][aria-pressed=true]');return m.length===1&&m[0].dataset.valor==='${v}'`)}
  // A cor do cabelo é conferida nas duas categorias, com cabelo e com barba.
  ok(`${c}, ${g}: ${itens.length} opções diferentes`,!vistos.has(undefined)&&vistos.size===itens.length&&marcou)}}
 // O que ainda não foi salvo não vai para os dados e não se perde ao mudar de aba.
 ok('nada é gravado antes de salvar',await guardado()===null);
 await categoria('cabelo');await escolher('cabelo','cacheado');await aba('treinos');await aba('avaliacoes');
 ok('mudar de aba não perde a edição',await js(`return document.querySelector('[data-valor=cacheado]')?.getAttribute('aria-pressed')==='true'`));
 await acao('cancelar-avatar');ok('cancelar não grava',await guardado()===null&&(await texto()).includes('Criar avatar'));
 await acao('editar-avatar');await categoria('barba');await escolher('barba','cheia');await escolher('corCabelo','castanho');await categoria('cabelo');await escolher('cabelo','cacheado');await desenho();await foto('av3-cabelo');
 await acao('salvar-avatar');const salvo=await desenho();ok('salva só as escolhas',(await guardado())?.barba==='cheia'&&(await guardado()).cabelo==='cacheado'&&JSON.stringify(await guardado()).length<260);
 await foto('av4-salvo');await recarrega(400);await aba('avaliacoes');ok('continua igual ao abrir de novo',(await desenho())?.h===salvo.h);
 await acao('editar-avatar');await escolher('pele','negra');await acao('cancelar-avatar');ok('cancelar a edição mantém o salvo',(await guardado()).pele==='media'&&(await desenho()).h===salvo.h);
 // Telas pequenas
 await tela(320,568);await dorme(100);ok('aba cabe em 320px',await cabe());await acao('editar-avatar');
 for(const [c] of lista){await categoria(c);await dorme(30);if(!await cabe()||!await js(`return [...document.querySelectorAll('.categorias button,.opcao')].every(b=>b.scrollWidth<=b.clientWidth)`))ok(`${c} cabe em 320px`,false)}
 ok('edição cabe em 320px',await cabe());await categoria('cabelo');await desenho();await foto('av5-320');
 await js(`scrollTo(0,9999)`);await dorme(80);ok('rolando até o fim, o avatar continua à vista e os botões aparecem',await js(`const c=document.querySelector('.avatar-grande').getBoundingClientRect(),b=document.querySelector('[data-acao=salvar-avatar]').getBoundingClientRect(),f=document.querySelector('.avatar-fixo').getBoundingClientRect(),n=document.querySelector('#abas').getBoundingClientRect();return c.top>=0&&b.top>=f.bottom&&b.bottom<=n.top`));await foto('av8-320-fim');await acao('cancelar-avatar');await tela(393);
 // Dados adulterados e falta de internet
 await js(`const d=JSON.parse(localStorage.getItem('meu-treino-dados'));d.avatar.cabelo='"><b>x';localStorage.setItem('meu-treino-dados',JSON.stringify(d))`);await recarrega(300);await aba('avaliacoes');
 ok('escolha adulterada volta ao padrão',!!await desenho()&&!(await texto()).includes('"><b>x'));
 await recarrega(600);ok('as partes usadas ficam guardadas para abrir sem internet',await js(`const A=await import('./js/avatar.js');const a=JSON.parse(localStorage.getItem('meu-treino-dados')).avatar;for(const p of A.partesDoAvatar(A.limparAvatar(a)))if(!await caches.match('icones/avatar/'+p+'.webp'))return false;return true`));
 ok('sem erros na página',!reais().length);if(reais().length)console.log(reais());erros.length=0;
 await js(`const r=await navigator.serviceWorker.getRegistrations();for(const x of r)await x.unregister();for(const k of await caches.keys())await caches.delete(k)`);
 await cmd('Network.enable');await cmd('Network.setCacheDisabled',{cacheDisabled:true});await cmd('Network.setBlockedURLs',{urls:['*icones/avatar*']});await recarrega(500);await aba('avaliacoes');await dorme(1000);
 ok('sem as imagens, a aba funciona e mostra um botão',await js(`const b=document.querySelector('.meu-avatar');return !!b.querySelector('.falhou')&&b.offsetHeight>=44`));await foto('av6-sem-imagem');
 await acao('editar-avatar');await dorme(900);ok('a edição avisa que faltou baixar',(await texto()).includes('Confira a internet'));
 await cmd('Network.setBlockedURLs',{urls:[]});await escolher('pele','clara');ok('tenta de novo no próximo toque',!!await desenho()&&!(await texto()).includes('Confira a internet'));await acao('cancelar-avatar');
 // Remover
 await aba('dados');await js(`document.querySelector('[data-acao=remover-avatar]').scrollIntoView({block:'center'})`);await foto('av7-conta');await acao('remover-avatar');await acao('aviso-nao');ok('remover pergunta antes',!!await guardado());
 await acao('remover-avatar');await acao('aviso-sim');await dorme(150);ok('remove o avatar',await guardado()===null&&await js(`return !document.querySelector('[data-acao=remover-avatar]')&&(JSON.parse(localStorage.getItem('meu-treino-dados')).avaliacoes.length===3)`));
}catch(e){console.log('FALHA',e.message);process.exitCode=1}
fechar();
