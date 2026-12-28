// Teste da tela de abertura no Chrome: npm run test:tela-abertura
import { writeFileSync } from 'node:fs';
import { abrirApp } from './navegador.mjs';
const { dorme, erros, cmd, js, ok, fechar } = await abrirApp(5890);
const tela = (width, height) => cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1.5, mobile: true });
const aberta = () => js(`return !!document.querySelector('#abertura')`);
const recarregar = async () => { await cmd('Page.reload'); await dorme(100);
  await js(`while(document.readyState!=='complete')await new Promise(o=>setTimeout(o,20))`); };
const pose = () => js(`return [...document.querySelectorAll('.pose')].filter(p=>getComputedStyle(p).opacity>.5).map(p=>p.className.split(' ')[1]).join()`);
const foto = async f => writeFileSync(`previa/${f}.png`, Buffer.from((await cmd('Page.captureScreenshot')).data, 'base64'));
// Congela a animação em um instante, para conferir sem depender da velocidade do computador.
const instante = t => js(`while(!document.querySelector('#abertura.pronta'))await new Promise(o=>setTimeout(o,20));document.querySelector('#abertura').getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=${t}});await new Promise(o=>requestAnimationFrame(()=>requestAnimationFrame(o)))`);
try {
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `new MutationObserver(()=>{const a=document.querySelector('#abertura');
    if(a?.classList.contains('pronta'))window.t0??=performance.now();if(window.t0&&!a)window.t1??=performance.now()}).observe(document,{subtree:true,childList:true,attributes:true})` });
  await tela(393, 852); await recarregar();
  ok('aparece ao abrir', await aberta());
  await dorme(5700);
  const ms = await js(`return Math.round(window.t1-window.t0)`);
  ok(`some sozinha em 5 segundos (${ms} ms)`, ms >= 4900 && ms <= 5400);
  ok('app aparece embaixo', await js(`return document.querySelector('#conteudo').children.length>0`));

  for (const [w, h] of [[393, 852], [320, 568], [852, 393]]) {
    await tela(w, h); await recarregar(); await instante(500);
    ok(`${w}x${h}: nome, personagem e barra em ordem, centralizados e inteiros`, await js(`
      const c=['.nome','.poses','.barra'].map(s=>document.querySelector('#abertura '+s).getBoundingClientRect());
      return c.every(r=>Math.abs(r.x+r.width/2-innerWidth/2)<2&&r.top>=0&&r.bottom<=innerHeight)&&c[0].bottom<=c[1].top&&c[1].bottom<=c[2].top`));
    await foto(`t3-abertura-${w}`);
  }
  await tela(393, 852); await recarregar();
  const poses = []; for (const t of [600, 1850, 3100, 4350]) { await instante(t); poses.push(await pose()); await foto(`t3-pose-${t}`); }
  const trocas = []; for (const t of [1250, 2500, 3750]) { await instante(t); trocas.push(await pose()); }
  ok('na troca aparece uma pose só: ' + trocas, trocas.join() === 'lado,costas,lado');
  ok('poses em ordem: ' + poses, poses.join() === 'frente,lado,costas,lado');

  // O recorte já apagou cabelo, axilas e canelas uma vez: confere que o personagem está inteiro e sem fundo.
  for (const n of ['frente', 'lado', 'costas']) {
    const r = await js(`const i=new Image();i.src='icones/pose-${n}.webp';await i.decode();
      const c=document.createElement('canvas'),w=c.width=i.width,h=c.height=i.height,x=c.getContext('2d');x.drawImage(i,0,0);
      const d=x.getImageData(0,0,w,h).data,vazio=k=>d[k*4+3]<128,fora=new Uint8Array(w*h),pilha=[0];fora[0]=1;
      while(pilha.length){const k=pilha.pop(),l=k%w;for(const v of [l&&k-1,l<w-1&&k+1,k-w,k+w])if(v>0&&v<w*h&&!fora[v]&&vazio(v)){fora[v]=1;pilha.push(v)}}
      let furos=0,fundo=0;for(let k=0;k<w*h;k++){if(fora[k])fundo++;else if(vazio(k))furos++}
      let linhas=0;for(let y=20;y<860;y++){let tem=false;for(let l=0;l<w;l++)if(!vazio(y*w+l)){tem=true;break}if(!tem)linhas++}
      return {furos,linhas,fundo:Math.round(fundo/w/h*100)}`);
    ok(`personagem inteiro (${n}): ${JSON.stringify(r)}`, r.furos === 0 && r.linhas === 0 && r.fundo > 40);
  }

  // Barra: anilhas entram de dentro para fora, dos dois lados igual, e saem na ordem inversa.
  await recarregar(); const barra = [];
  for (const t of [20, 350, 600, 900, 1250, 1950, 2130, 2400]) { await instante(t); await foto(`t3-barra-${t}`);
    barra.push(await js(`const v=l=>[...document.querySelectorAll(l+' .p')].filter(p=>getComputedStyle(p).opacity>.9).map(p=>p.className.slice(-1)).sort().join('');
      const [a,b]=[v('.lado-barra:not(.direito)'),v('.direito')];return a===b?a:'lados diferentes'`)); }
  ok('barra é carregada: ' + barra.join('|'), barra.join('|') === '|1|12|123|123|12|1|');

  await recarregar();
  await js(`window.cliques=0;document.querySelector('#conteudo').addEventListener('click',()=>window.cliques++)`);
  for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x: 190, y: 300, button: 'left', clickCount: 1 });
  await dorme(500);
  ok('toque pula, sem apertar o que está embaixo', !await aberta() && await js(`return window.cliques===0`));

  await js(`const L=await import('./js/logica.js');const e=L.estadoInicial();L.adicionarExercicio(e,'A',{nome:'Supino',series:'2'});
    localStorage.setItem('meu-treino-dados',JSON.stringify(e));localStorage.setItem('meu-treino-andamento',JSON.stringify(L.iniciarAndamento(e.treinos[0],'2026-12-28')))`);
  await recarregar();
  ok('não aparece no meio do treino', !await aberta() && await js(`return document.querySelector('#conteudo').innerText.includes('Supino')`));
  // Arquivo que falha: recarrega uma vez só, e o app nunca fica preso atrás da abertura.
  await js(`localStorage.removeItem('meu-treino-andamento');for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister()`);
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `sessionStorage.vezes=+(sessionStorage.vezes||0)+1` });
  await cmd('Network.enable');
  const semArquivo = async urls => { await js(`sessionStorage.clear()`); await cmd('Network.setBlockedURLs', { urls });
    await cmd('Page.reload', { ignoreCache: true }); await dorme(1500); return js(`return +sessionStorage.vezes`); };
  for (const f of ['css/estilo.css', 'css/abertura.css', 'js/logica.js', 'icones/nome.webp']) {
    const vezes = await semArquivo([`*${f}`]);
    ok(`sem ${f}: recarrega uma vez só (${vezes} aberturas)`, vezes === 2);
  }
  ok('sem abertura.js: o app abre direto', await semArquivo(['*js/abertura.js']) === 1 && !await aberta()
    && await js(`return document.querySelector('#conteudo').children.length>0`));
  ok('com tudo: não recarrega', await semArquivo([]) === 1 && await aberta()
    && await js(`return sessionStorage.getItem('meu-treino-recarregou')===null`));
  ok('ícones do manifesto abrem', await js(`const m=await(await fetch('manifest.webmanifest')).json();
    return (await Promise.all(m.icons.map(async x=>{const i=new Image();i.src=x.src;await i.decode();return i.naturalWidth+'x'+i.naturalHeight===x.sizes}))).every(Boolean)`));
  // Os arquivos bloqueados de propósito acima geram este erro.
  const outros = erros.filter(e => !/ERR_BLOCKED_BY_CLIENT/.test(e));
  console.log('erros inesperados:', outros); if (outros.length) process.exitCode = 1;
} catch (e) { console.log('FALHA', e); process.exitCode = 1; } finally { fechar(); }
