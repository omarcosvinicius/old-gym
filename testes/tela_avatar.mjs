// Teste de telas do avatar: criar, editar, cancelar, remover, todas as opções, sem internet: npm run test:tela-avatar
import {abrirApp} from './navegador.mjs';
import {estadoExemplo} from './exemplo.mjs';
const {dorme,erros,cmd,recarrega,js,foto,ok,clic,aba,texto,fechar}=await abrirApp(5530);
const tela=(width,height=852)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1.5,mobile:true});
// Falha passageira do Chrome ao baixar uma parte: o app tenta de novo, e o teste das opções confere o desenho.
const reais=()=>erros.filter(e=>!/ERR_FAILED .*icones\/(avatar|corpo)/.test(e));
const cabe=()=>js(`return document.documentElement.scrollWidth<=innerWidth`);
const guardado=()=>js(`return JSON.parse(localStorage.getItem('meu-treino-dados')||'{}').avatar??null`);
const acao=a=>clic(`[data-acao=${a}]`);
// Espera a prévia do que foi pedido por último e devolve um resumo dos pontos do desenho.
const desenho=()=>js(`for(let i=0;i<200;i++){const t=[...document.querySelectorAll('[data-avatar]')];if(t.length&&t.every(c=>c.dataset.pronto&&c.dataset.pronto===c.dataset.pedido)){
  let h=0,n=0;for(const c of t){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let k=0;k<d.length;k++){h=(h*31+d[k])|0;if(k%4===3&&d[k])n++}}return {h,n}}await new Promise(o=>setTimeout(o,25))}return null`);
const escolher=(g,v)=>clic(`[data-acao=opcao-avatar][data-id=${g}][data-valor=${v}]`);
const categoria=c=>clic(`[data-acao=categoria-avatar][data-id=${c}]`);
try{
 await tela(393);
 await js(`localStorage.setItem('meu-treino-dados',${JSON.stringify(JSON.stringify(estadoExemplo()))})`);
 await recarrega(500);await aba('avaliacoes');
 ok('sem avatar: a aba continua igual, com o botão de criar',(await texto()).includes('Criar avatar')&&await js(`return !document.querySelector('[data-avatar]')`));await foto('av1-sem');
 ok('nada do avatar é baixado antes de criar',await js(`return !performance.getEntriesByType('resource').some(r=>/icones\\/(avatar|corpo)\\//.test(r.name))`));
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
 await acao('salvar-avatar');const salvo=await desenho();ok('salva só as escolhas',(await guardado())?.barba==='cheia'&&(await guardado()).cabelo==='cacheado'&&JSON.stringify(await guardado()).length<330);
 await foto('av4-salvo');await recarrega(400);await aba('avaliacoes');ok('continua igual ao abrir de novo',(await desenho())?.h===salvo.h);
 // Corpo inteiro: toque no avatar, e o desenho segue a última avaliação.
 const corpo=()=>js(`return JSON.parse(document.querySelector('[data-avatar]').dataset.pronto).corpo??null`);
 const avaliar=x=>js(`const d=JSON.parse(localStorage.getItem('meu-treino-dados'));d.avaliacoes.push({id:'extra'+d.avaliacoes.length,data:'2099-01-0'+d.avaliacoes.length,...${JSON.stringify(x)}});localStorage.setItem('meu-treino-dados',JSON.stringify(d))`);
 // Primeiro toque: a pessoa escolhe o corpo.
 const minis=()=>js(`for(let i=0;i<400;i++){const t=[...document.querySelectorAll('[data-mini]')];if(t.length===10&&t.every(c=>c.dataset.pronto&&c.dataset.pronto===c.dataset.pedido))return new Set(t.map(c=>c.toDataURL())).size;await new Promise(o=>setTimeout(o,25))}return 0`);
 const pegar=c=>clic(`[data-acao=corpo-avatar][data-id=${c}]`),marcado=()=>js(`return [...document.querySelectorAll('[data-acao=corpo-avatar][aria-pressed=true]')].map(b=>b.dataset.id).join()`);
 const t0=Date.now();await acao('ver-avatar');ok('o primeiro toque mostra os 10 corpos, todos diferentes',await minis()===10);console.log('miniaturas:',Date.now()-t0,'ms');
 ok('nenhum corpo marcado, uma sugestão e o busto na prévia',await marcado()===''&&await corpo()===null&&await js(`return document.querySelectorAll('.corpos small').length===1`)&&(await texto()).includes('mais parecido'));await foto('av14-escolher');
 await acao('salvar-avatar');ok('salvar sem escolher pede a escolha',(await js(`return document.querySelector('#aviso').textContent`)).includes('Escolha o seu corpo')&&!(await guardado()).corpo);await acao('aviso-nao');
 await pegar('c2');await desenho();ok('tocar marca e mostra o corpo',await marcado()==='c2'&&await corpo()==='c2');await foto('av15-escolhido');
 await acao('cancelar-avatar');ok('cancelar a escolha não grava',!(await guardado()).corpo&&(await texto()).includes('Nova avaliação'));
 await acao('ver-avatar');await pegar('c5');await acao('salvar-avatar');ok('salvar guarda a escolha e abre o corpo inteiro',(await guardado()).corpo?.inicial==='c5');
 const inteiro=await desenho();ok('toque abre o corpo inteiro',/^c\d+$/.test(await corpo())&&inteiro.n>300000&&(await texto()).includes('Editar'));await foto('av9-corpo');
 ok('privacidade: pede sempre os 10 corpos, sem revelar qual é o da pessoa',await js(`const n=performance.getEntriesByType('resource').map(r=>r.name).filter(x=>x.includes('/icones/corpo/')).map(x=>x.split('/').pop());return new Set(n).size===10&&n.every(x=>x.endsWith('-bermuda.webp'))`));
 // Na bermuda preta, os pontos dourados na perna direita só podem ser da logo.
 const logos=await js(`const A=await import('./js/avatar.js');const r=[];for(let i=1;i<=10;i++){const c=document.createElement('canvas');await A.desenharAvatar(c,A.AVATAR_PADRAO,'c'+i);
  const d=c.getContext('2d').getImageData(405,1080,405,48).data;let n=0,min=999,max=0;for(let k=0;k<d.length;k+=4)if(d[k]>120&&d[k]-d[k+2]>60){n++;const x=k/4%405;min=Math.min(min,x);max=Math.max(max,x)}r.push([n,max-min])}return r`);
 ok('as 10 bermudas têm o nome do app, maior nos corpos maiores',logos.every(([n,l])=>n>300&&l>60&&l<170)&&logos[9][1]>logos[0][1]);if(process.exitCode)console.log(JSON.stringify(logos));
 ok('o corpo cabe na tela, com os botões',await js(`const c=document.querySelector('.avatar-inteiro').getBoundingClientRect(),b=document.querySelector('[data-acao=editar-avatar]').getBoundingClientRect(),n=document.querySelector('#abas').getBoundingClientRect();return c.width>150&&Math.abs(c.height/c.width-1155/540)<.02&&b.bottom<=n.top`));
 await acao('editar-avatar');await escolher('pele','negra');await acao('cancelar-avatar');ok('cancelar a edição volta ao corpo, sem mudar',(await guardado()).pele==='media'&&(await desenho()).h===inteiro.h);
 await acao('editar-avatar');await categoria('roupa');await desenho();ok('a categoria Roupa mostra o corpo',!!await corpo());await escolher('roupa','sunga');await escolher('corRoupa','vermelha');await escolher('corRegata','azul');await desenho();ok('a Roupa mostra o corpo e o busto',await js(`const t=[...document.querySelectorAll('[data-avatar]')];return t.length===2&&!JSON.parse(t[1].dataset.pronto).corpo&&t.every(c=>c.offsetWidth>80)`));await foto('av10-roupa');await escolher('corRegata','preta');
 await acao('salvar-avatar');ok('salva a roupa e a cor',(await guardado()).roupa==='sunga'&&(await guardado()).corRoupa==='vermelha'&&(await desenho()).h!==inteiro.h);
 await acao('voltar');ok('voltar mostra as avaliações, com o busto igual',(await texto()).includes('Nova avaliação')&&(await desenho()).h===salvo.h);
 // As avaliações novas partem do corpo escolhido (c5): diferença no percentual e na massa magra / altura².
 const partida=(await guardado()).corpo,altura=await js(`return JSON.parse(localStorage.getItem('meu-treino-dados')).avaliacoes.filter(a=>a.altura).sort((a,b)=>b.data.localeCompare(a.data))[0].altura`);
 for(const [g,m,c] of [[0,-2,'c2'],[18,0,'c10'],[-5,2,'c7'],[1,.5,'c5']]){const percGordura=partida.gordura+g;await avaliar({peso:(partida.magra+m)*(altura/100)**2/(1-percGordura/100),percGordura});await recarrega(300);await aba('avaliacoes');await acao('ver-avatar');await desenho();ok('a avaliação nova muda o corpo: '+c,await corpo()===c);await foto('av11-'+c)}
 ok('o corpo fica guardado para abrir sem internet',await js(`await new Promise(o=>setTimeout(o,500));for(let i=1;i<=10;i++)if(!await caches.match('icones/corpo/c'+i+'-sunga.webp'))return false;return true`));
 await avaliar({cintura:80});await recarrega(300);await aba('avaliacoes');await acao('ver-avatar');await desenho();ok('avaliação sem peso e percentual não muda o corpo',await corpo()==='c5');
 const antes=await js(`return localStorage.getItem('meu-treino-dados')`);
 await js(`const d=JSON.parse(localStorage.getItem('meu-treino-dados'));delete d.avatar.corpo;d.avaliacoes=d.avaliacoes.slice(-1);localStorage.setItem('meu-treino-dados',JSON.stringify(d))`);await recarrega(300);await aba('avaliacoes');await acao('ver-avatar');await desenho();
 ok('sem escolha e sem os dados, só o busto e a explicação',await corpo()===null&&(await texto()).includes('percentual de gordura'));await foto('av12-busto');
 await acao('editar-avatar');await categoria('roupa');await desenho();ok('sem corpo, a Roupa explica',await corpo()===null&&(await texto()).includes('fica guardada'));await acao('cancelar-avatar');await acao('voltar');
 await js(`localStorage.setItem('meu-treino-dados',${JSON.stringify(antes)})`);
 await js(`const d=JSON.parse(localStorage.getItem('meu-treino-dados'));d.avaliacoes=d.avaliacoes.filter(a=>!a.id.startsWith('extra'));localStorage.setItem('meu-treino-dados',JSON.stringify(d))`);await recarrega(300);await aba('avaliacoes');
 // Trocar o corpo depois, em Editar
 await acao('ver-avatar');ok('sem as avaliações novas, volta o corpo escolhido',!!await desenho()&&await corpo()==='c5');await acao('editar-avatar');await categoria('corpo');await minis();ok('Editar marca o corpo atual',await marcado()==='c5');
 await pegar('c4');await categoria('pele');await escolher('pele','clara');await acao('salvar-avatar');await desenho();ok('trocar o corpo em Editar',await corpo()==='c4'&&(await guardado()).corpo.inicial==='c4');await acao('voltar');
 // Telas pequenas
 await tela(320,568);await dorme(100);ok('aba cabe em 320px',await cabe());await acao('ver-avatar');await desenho();ok('corpo inteiro cabe em 320px',await cabe());await foto('av13-corpo-320');await acao('editar-avatar');
 for(const [c] of lista){await categoria(c);await dorme(30);if(!await cabe()||!await js(`return [...document.querySelectorAll('.categorias button,.opcao')].every(b=>b.scrollWidth<=b.clientWidth)`))ok(`${c} cabe em 320px`,false)}
 ok('edição cabe em 320px',await cabe());await categoria('corpo');await minis();ok('a escolha do corpo cabe em 320px, com botões de 44px',await cabe()&&await js(`return [...document.querySelectorAll('.corpos button')].every(b=>b.offsetWidth>=44&&b.scrollWidth<=b.clientWidth)`));await foto('av16-corpos-320');await categoria('cabelo');await desenho();await foto('av5-320');
 await js(`scrollTo(0,9999)`);await dorme(80);ok('rolando até o fim, o avatar continua à vista e os botões aparecem',await js(`const c=document.querySelector('.avatar-grande').getBoundingClientRect(),b=document.querySelector('[data-acao=salvar-avatar]').getBoundingClientRect(),f=document.querySelector('.avatar-fixo').getBoundingClientRect(),n=document.querySelector('#abas').getBoundingClientRect();return c.top>=0&&b.top>=f.bottom&&b.bottom<=n.top`));await foto('av8-320-fim');await acao('cancelar-avatar');await acao('voltar');await tela(393);
 // Dados adulterados e falta de internet
 await js(`const d=JSON.parse(localStorage.getItem('meu-treino-dados'));d.avatar.cabelo='"><b>x';localStorage.setItem('meu-treino-dados',JSON.stringify(d))`);await recarrega(300);await aba('avaliacoes');
 ok('escolha adulterada volta ao padrão',!!await desenho()&&!(await texto()).includes('"><b>x'));
 await recarrega(600);ok('as partes usadas ficam guardadas para abrir sem internet',await js(`const A=await import('./js/avatar.js');const a=JSON.parse(localStorage.getItem('meu-treino-dados')).avatar;for(const p of A.partesDoAvatar(A.limparAvatar(a)))if(!await caches.match('icones/avatar/'+p+'.webp'))return false;return true`));
 ok('sem erros na página',!reais().length);if(reais().length)console.log(reais());erros.length=0;
 await js(`const r=await navigator.serviceWorker.getRegistrations();for(const x of r)await x.unregister();for(const k of await caches.keys())await caches.delete(k)`);
 await cmd('Network.enable');await cmd('Network.setCacheDisabled',{cacheDisabled:true});await cmd('Network.setBlockedURLs',{urls:['*icones/avatar*','*icones/corpo*']});await recarrega(500);await aba('avaliacoes');await dorme(1000);
 ok('sem as imagens, a aba funciona e mostra um botão',await js(`const b=document.querySelector('.meu-avatar');return !!b.querySelector('.falhou')&&b.offsetHeight>=44`));await foto('av6-sem-imagem');
 await acao('ver-avatar');await dorme(900);ok('o corpo inteiro avisa que faltou baixar',(await texto()).includes('Confira a internet'));await acao('editar-avatar');await dorme(900);ok('a edição avisa que faltou baixar',(await texto()).includes('Confira a internet'));
 await cmd('Network.setBlockedURLs',{urls:[]});await escolher('pele','clara');ok('tenta de novo no próximo toque',!!await desenho()&&!(await texto()).includes('Confira a internet'));await acao('cancelar-avatar');await acao('voltar');
 // Remover
 await aba('dados');await js(`document.querySelector('[data-acao=remover-avatar]').scrollIntoView({block:'center'})`);await foto('av7-conta');await acao('remover-avatar');await acao('aviso-nao');ok('remover pergunta antes',!!await guardado());
 await acao('remover-avatar');await acao('aviso-sim');await dorme(150);ok('remove o avatar',await guardado()===null&&await js(`return !document.querySelector('[data-acao=remover-avatar]')&&(JSON.parse(localStorage.getItem('meu-treino-dados')).avaliacoes.length===3)`));
}catch(e){console.log('FALHA',e.message);process.exitCode=1}
fechar();
