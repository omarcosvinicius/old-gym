// Teste de telas do modo treino, dos treinos extras, das cargas e dos gráficos: npm run test:tela-treino
// Simula também um celular sem vibração e sem trava de tela, como os iPhones mais antigos.
import {abrirApp} from './navegador.mjs';
const {dorme,erros,cmd,recarrega,js,foto,ok,clic,aba,texto,fechar}=await abrirApp(5490);
const tela=(width,height=852)=>cmd('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1.5,mobile:true});
const cabe=()=>js(`return document.documentElement.scrollWidth<=innerWidth`);
const dados=()=>js(`return JSON.parse(localStorage.getItem('meu-treino-dados'))`);
const visivel=()=>js(`return !document.querySelector('#descanso p').hidden&&!document.querySelector('#descanso').hidden`);
const aviso=()=>js(`const a=document.querySelector('#aviso');return a.hidden?'':a.innerText`);
const envia=(form,o)=>js(`const f=document.querySelector('${form}');for(const [k,v] of Object.entries(${JSON.stringify(o)}))f.elements[k].value=v;f.requestSubmit()`);
const naVez=acao=>clic(`[data-acao=${acao}]`);
try{
 await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`window.vibrou=0;Object.defineProperty(navigator,'vibrate',{configurable:true,value:()=>{window.vibrou++}});`});
 await tela(393);await dorme(400);
 await js(`const L=await import('./js/logica.js');const e=L.estadoInicial();L.definirFoco(e,'A','Peito e tríceps');
  const s=L.adicionarExercicio(e,'A',{nome:'Supino reto',series:'2',repeticoes:'8-12',carga:'22 kg',obs:'Banco na posição 3'});L.adicionarExercicio(e,'A',{nome:'Prancha <b>x</b>'});
  s.historico=[['2026-11-02',18],['2026-11-20',20]].map(([data,c])=>({data,tipo:'total',grupos:[{alvo:'8-12',cargas:[c],feitas:[8,8]}]}));
  [['2026-06-01',86],['2026-09-01',82.4],['2026-12-01',80]].forEach(([data,peso])=>L.salvarAvaliacao(e,{data,peso,cintura:peso+8}));
  localStorage.setItem('meu-treino-dados',JSON.stringify(e))`);
 await recarrega(600);
 await clic('[data-acao=novo-treino]');ok('cria o treino D',(await dados()).treinos.length===4);
 for(let i=0;i<2;i++)await clic('[data-acao=novo-treino]');
 ok('para no treino F',await js(`return !document.querySelector('[data-acao=novo-treino]')&&document.querySelectorAll('.letras button').length===6`));
 await tela(320,568);await dorme(150);ok('6 treinos cabem na tela pequena',await cabe());await foto('t2-seis-treinos');await tela(393);
 await naVez('editar-treino');await envia('#form-treino',{foco:'Abdômen <i>y</i>'});ok('foco vira o título, como texto',(await texto()).includes('Abdômen <i>y</i>'));
 await naVez('editar-treino');await foto('t2-editar-treino');await naVez('excluir-treino');await dorme(100);ok('excluir pergunta antes',(await aviso()).includes('Excluir o treino F?')&&(await dados()).treinos.length===6);
 await naVez('aviso-nao');ok('cancelar não exclui e mantém a janela',(await dados()).treinos.length===6&&await js(`return !!document.querySelector('#form-treino')`));
 await naVez('excluir-treino');await naVez('aviso-sim');await dorme(200);ok('exclui o treino F',(await dados()).treinos.length===5&&await js(`return document.querySelector('#modal').hidden`));
 await clic('[data-acao=escolher-treino][data-id=A]');await js(`document.querySelector('[data-acao=editar-treino]').click()`);ok('A, B e C não têm excluir',await js(`return !document.querySelector('[data-acao=excluir-treino]')`));await naVez('fechar-modal');await foto('t2-ficha');
 // Menu do exercício, erro no formulário e carga pela ficha
 await naVez('menu-exercicio');await foto('t2-menu');await naVez('descer');ok('mover mantém o menu aberto',(await dados()).treinos[0].exercicios[1].nome==='Supino reto'&&await js(`return document.querySelector('[data-acao=descer]').disabled`));
 await naVez('subir');await naVez('editar-exercicio');await envia('#form-ex',{nome:' '});ok('erro aparece na janela',await js(`return document.querySelector('#modal .erro').innerText.includes('nome')`));await foto('t2-erro');
 await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);ok('Esc fecha a janela',await js(`return document.querySelector('#modal').hidden`));
 // Cadastro: técnicas, tipo de carga, exemplos por cima e erro por grupo
 const linhas=l=>js(`const q=[...document.querySelectorAll('.linha-serie')];${JSON.stringify(l)}.forEach((v,i)=>Object.entries(v).forEach(([k,x])=>{q[i].querySelector('[data-campo='+k+']').value=x}))`);
 const opcao=async(i,t)=>{await js(`document.querySelectorAll('[data-op=opcoes]')[${i}].click()`);await dorme(50);await js(`document.querySelector('#aviso [data-id=${t}]').click()`);await dorme(50)};
 const salva=()=>js(`document.querySelector('#form-ex').requestSubmit()`),erro=()=>js(`return document.querySelector('#modal .erro').innerText`);
 await naVez('novo-exercicio');await js(`document.querySelector('#form-ex').elements.nome.value='Puxada'`);await linhas([{series:'3',reps:'12',carga:'60'}]);
 await clic('[data-op=nova]');await opcao(1,'cluster');await linhas([{},{series:'2',reps:'4+4+4',carga:'x'}]);await foto('t5-cadastro');await salva();ok('erro diz qual grupo',(await erro()).includes('Grupo 2: Carga inválida'));
 await clic('[data-op=ajuda]');ok('exemplos abrem por cima',(await aviso()).includes('Drop-set'));await foto('t5-exemplos');await naVez('aviso-nao');ok('sem perder o que foi digitado',await js(`return document.querySelectorAll('.linha-serie [data-campo=reps]')[1].value==='4+4+4'`));
 await tela(320,568);await dorme(100);ok('cadastro cabe na tela pequena',await js(`const f=document.querySelector('.folha');return f.scrollWidth<=f.clientWidth`));await foto('t5-cadastro-320');await tela(393);
 await linhas([{},{carga:'72,5'}]);await salva();let px=(await dados()).treinos[0].exercicios[2];ok('cadastra em grupos',px.grupos.length===2&&px.grupos[1].tecnica==='cluster'&&px.grupos[1].cargas[0]===72.5&&(await texto()).includes('2 × 4+4+4 cluster, 10s'));
 await naVez('novo-exercicio');await js(`const f=document.querySelector('#form-ex');f.elements.nome.value='Cross';f.querySelector('[value=halter]').click()`);await opcao(0,'drop');await linhas([{series:'3',reps:'10+10',carga:'20+15'}]);await salva();ok('cadastra drop-set por halter',(await texto()).includes('20 + 15 kg')&&(await texto()).includes('Peso de cada halter'));
 await js(`document.querySelectorAll('[data-acao=menu-exercicio]')[2].click()`);await naVez('juntar');ok('bi-set aparece junto',await js(`return document.querySelectorAll('.par .ex').length===2`));await foto('t5-ficha');
 for(let i=0;i<2;i++){await js(`document.querySelectorAll('[data-acao=menu-exercicio]')[2].click()`);await clic('#modal [data-acao=editar-exercicio]');await naVez('excluir-exercicio');await naVez('aviso-sim');await dorme(80)}ok('excluir desfaz o bi-set',(await dados()).treinos[0].exercicios.length===2);
 // Modo treino
 await naVez('iniciar-treino');ok('abre o modo treino',(await texto()).includes('0 de 2')&&(await texto()).includes('Faltam 2 exercícios'));
 ok('HTML do nome aparece como texto',(await texto()).toLowerCase().includes('<b>x</b>'));
 ok('não conclui com exercício por fazer',await js(`return document.querySelector('[data-acao=concluir-treino]').disabled`));
 const cargaHoje=v=>js(`const i=document.querySelector('[data-carga]');i.value='${v}';i.dispatchEvent(new Event('change',{bubbles:true}))`);
 await cargaHoje('abc');ok('carga inválida avisa e volta',(await aviso()).includes('Não entendi a carga')&&await js(`return document.querySelector('[data-carga]').value==='22'`));await naVez('aviso-nao');
 // Digitação de verdade, com o cursor ainda no campo (sem simular o "change"): o celular pode fechar o app nessa hora.
 const digita=async v=>{await js(`const i=document.querySelector('[data-carga]');i.focus();i.select()`);await cmd('Input.insertText',{text:v})};
 const cargaGuardada=()=>js(`return Object.values(JSON.parse(localStorage.getItem('meu-treino-andamento')).hoje)[0]?.[0].cargas[0]`);
 await digita('23,5');ok('carga guardada enquanto digita',await cargaGuardada()===23.5);
 await digita('23,');ok('número incompleto não apaga a carga',await cargaGuardada()===23.5);await digita('23,5');
 await recarrega(600);ok('fechar o app com o cursor no campo não perde a carga',await js(`return document.querySelector('[data-carga]').value==='23,5'`));
 await digita('250');await digita('2500');await js(`document.activeElement.blur()`);ok('carga grande demais volta para a última aceita',(await aviso()).includes('Não entendi a carga')&&await cargaGuardada()===23.5&&await js(`return document.querySelector('[data-carga]').value==='23,5'`));await naVez('aviso-nao');
 await cargaHoje('24');ok('mudança de hoje fica marcada',await js(`return !!document.querySelector('.carga-hoje.mudou')`));
 await clic('[data-acao=mudar-serie][data-serie="1"]');await clic('[data-passo="1"]');await foto('t5-serie');await js(`document.querySelector('#form-serie').requestSubmit()`);ok('muda a repetição de uma série',await js(`return document.querySelector('.serie.mudou').textContent==='9'`));await foto('t5-treinando');
 await naVez('concluir-exercicio');ok('um toque conclui o exercício, sem abrir descanso',(await texto()).includes('1 de 2 exercícios concluídos')&&!await visivel());
 await naVez('refazer-exercicio');ok('desfazer volta',(await texto()).includes('0 de 2'));await naVez('concluir-exercicio');
 await js(`const s=document.querySelector('#tempo-descanso');s.value='90';s.dispatchEvent(new Event('change',{bubbles:true}))`);
 await naVez('descansar');ok('descanso começa pelo botão',await visivel());await dorme(300);await foto('t2-descanso');
 const seg=async()=>{const [m,x]=(await js(`return document.querySelector('#descanso-tempo').textContent`)).split(':').map(v=>parseInt(v,10));return m*60+x};
 const antes=await seg();await naVez('mais-descanso');await dorme(100);const depois=await seg();
 ok(`usa o tempo escolhido e +15 s soma (${antes} s para ${depois} s)`,antes>=80&&antes<=90&&depois-antes>=13&&depois-antes<=15);
 ok('barrinha do descanso',await js(`const w=+document.querySelector('#descanso-barra').getAttribute('width');return w>90&&w<=100`));
 await recarrega(600);ok('fechar e abrir mantém o treino e o descanso',(await texto()).includes('1 de 2')&&await visivel());
 await aba('calendario');ok('contagem segue nas outras abas',await visivel());await aba('treinos');
 await js(`const a=JSON.parse(localStorage.getItem('meu-treino-andamento'));a.fim=Date.now()+6000;localStorage.setItem('meu-treino-andamento',JSON.stringify(a))`);
 await recarrega();for(let i=0;i<90&&!await js(`return document.querySelector('#descanso').classList.contains('acabou')`);i++)await dorme(100);ok('avisa no fim do descanso',await js(`return window.vibrou===1&&document.querySelector('#descanso').classList.contains('acabou')`));await foto('t2-acabou');
 await naVez('parar-descanso');ok('Ok volta para o botão Descansar',!await visivel()&&await js(`return !document.querySelector('[data-acao=descansar]').hidden`));
 await tela(320,568);await dorme(150);ok('modo treino cabe na tela pequena',await cabe());await foto('t2-treino-320');await naVez('descansar');await dorme(100);ok('descanso cabe na tela pequena',await js(`const r=[...document.querySelectorAll('#descanso button,#descanso p')].filter(x=>x.offsetParent!==null||x.getClientRects().length).map(x=>x.getBoundingClientRect());return r.every(x=>x.left>=0&&x.right<=innerWidth)`));await foto('t2-descanso-320');await naVez('parar-descanso');await tela(393);
 await naVez('ver-ficha');ok('ficha mostra "Continuar"',(await texto()).includes('Continuar treino A')&&await js(`return document.querySelector('#descanso').hidden`));await naVez('continuar-treino');
 await naVez('pular-exercicio');ok('pular libera a conclusão',(await texto()).includes('1 concluído, 1 pulado')&&await js(`return !document.querySelector('[data-acao=concluir-treino]').disabled`));await foto('t2-completo');
 await js(`document.querySelector('.feito [data-acao=refazer-exercicio]').click()`);await naVez('pular-exercicio');ok('só pulados não valem treino',(await texto()).includes('Conclua pelo menos 1')&&await js(`return document.querySelector('[data-acao=concluir-treino]').disabled`));
 await naVez('refazer-exercicio');ok('"Fazer agora" desfaz o pulo',(await texto()).includes('1 pulado, 1 por fazer'));await naVez('concluir-exercicio');
 const hoje=await js(`return (await import('./js/logica.js')).dataISO(new Date())`);
 await naVez('concluir-treino');await dorme(200);await foto('t2-concluido');const jan=await js(`return document.querySelector('#modal').innerText`);ok('avisa que concluiu e pergunta da ficha',jan.includes('Treino A concluído!')&&jan.includes('Nesta semana: 1 de 3')&&jan.includes('de 22 kg para 24 kg'));ok('ficha ainda não mudou',(await dados()).treinos[0].exercicios[0].grupos[0].cargas[0]===22);
 await js(`document.querySelector('#modal').click();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);ok('tocar fora não fecha a pergunta',await js(`return !!document.querySelector('#form-atualizar')`));
 await recarrega(400);ok('app fechado antes da resposta: pergunta de novo',await js(`return document.querySelector('#modal').innerText.includes('de 22 kg para 24 kg')`));
 await js(`document.querySelector('#form-atualizar').requestSubmit()`);ok('atualizar muda a ficha',(await dados()).treinos[0].exercicios[0].grupos[0].cargas[0]===24);
 const d=await dados();
 ok('marca o dia no calendário',d.registros[hoje]==='A');ok('guarda a carga usada e o pulado',d.treinos[0].exercicios[0].historico.at(-1).grupos[0].cargas[0]===24&&d.treinos[0].exercicios[0].historico.at(-1).grupos[0].feitas.join()==='8,9'&&d.treinos[0].exercicios[1].historico.at(-1).pulado===true);
 ok('limpa o andamento',await js(`return localStorage.getItem('meu-treino-andamento')===null`));
 await naVez('evolucao');ok('evolução com frase e gráfico',await js(`return document.querySelectorAll('#modal [data-ponto]').length===3&&document.querySelector('#modal').innerText.includes('Evoluiu nas séries de 8 a 12')`));await foto('t2-cargas');await naVez('fechar-modal');
 await js(`document.querySelectorAll('[data-acao=evolucao]')[1].click()`);ok('histórico mostra "pulado"',await js(`return document.querySelector('.historico').innerText.includes('pulado')`));await naVez('fechar-modal');
 // Duas cópias do app abertas: a que estava parada não pode apagar a carga nem deixar de perguntar
 await recarrega(300);ok('respondida, a pergunta não volta',await js(`return document.querySelector('#modal').hidden`));
 await naVez('iniciar-treino');
 const {targetId}=await cmd('Target.createTarget',{url:await js(`return location.origin+'/'`),background:true});
 const aba2=new WebSocket((await(await fetch('http://127.0.0.1:5492/json')).json()).find(x=>x.id===targetId).webSocketDebuggerUrl);await new Promise(o=>aba2.onopen=o);
 let n2=0;const copia=x=>new Promise((o,erro)=>{const id=++n2,t=setTimeout(()=>erro(Error('a segunda aba não respondeu')),15000);
  const le=m=>{const r=JSON.parse(m.data);if(r.id!==id)return;clearTimeout(t);aba2.removeEventListener('message',le);o(r.result?.result?.value)};aba2.addEventListener('message',le);
  aba2.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression:`(()=>{const d=document;${x}})()`,returnByValue:true}}))});
 for(let i=0;i<100&&!await copia(`return !!d.querySelector('[data-carga]')`);i++)await dorme(100);
 await cargaHoje('20');await naVez('concluir-exercicio');
 await copia(`Object.defineProperty(d,'visibilityState',{configurable:true,value:'visible'});d.dispatchEvent(new Event('visibilitychange',{bubbles:true}));d.querySelector('[data-acao=concluir-exercicio]').click();d.querySelector('[data-acao=concluir-treino]').click();const s=d.querySelector('#aviso [data-acao=aviso-sim]');s?.click()`);await dorme(200);
 ok('a outra cópia mantém a carga e pergunta, com a menor desmarcada',await copia(`const c=d.querySelector('#form-atualizar input');return !!c&&!c.checked&&d.querySelector('#modal').innerText.includes('de 24 kg para 20 kg (menor)')`));
 await copia(`d.querySelector('[data-acao=so-hoje]').click()`);const dc=(await dados()).treinos[0].exercicios[0];ok('"Só hoje" mantém a ficha e guarda o histórico',dc.grupos[0].cargas[0]===24&&dc.historico.at(-1).grupos[0].cargas[0]===20);
 aba2.close();await cmd('Target.closeTarget',{targetId});await recarrega(300);
 // Outro treino no mesmo dia pergunta antes de trocar
 await js(`const d=JSON.parse(localStorage.getItem('meu-treino-dados'));d.registros['${hoje}']='B';localStorage.setItem('meu-treino-dados',JSON.stringify(d))`);await recarrega(300);
 await naVez('iniciar-treino');await naVez('concluir-exercicio');await naVez('concluir-exercicio');await naVez('concluir-treino');await dorme(100);ok('dia já marcado: pergunta',(await aviso()).includes('Trocar para o treino A?'));
 await naVez('aviso-nao');ok('não trocar mantém o treino aberto',(await dados()).registros[hoje]==='B'&&(await texto()).includes('Concluir treino'));
 await naVez('concluir-treino');await naVez('aviso-sim');await dorme(100);ok('trocar marca o novo',(await dados()).registros[hoje]==='A');await naVez('aviso-nao');
 await naVez('iniciar-treino');await naVez('cancelar-treino');await foto('t2-cancelar');await naVez('aviso-sim');await dorme(100);ok('cancelar volta para a ficha',(await texto()).includes('Iniciar treino A'));
 await aba('avaliacoes');await foto('t2-evolucao');
 await js(`document.querySelector('[data-ponto]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);ok('tocar no ponto mostra o valor',(await texto()).includes('01/06/2026: 86 kg'));
 await js(`const s=document.querySelector('#medida');s.value='cintura';s.dispatchEvent(new Event('change',{bubbles:true}))`);ok('troca a medida',(await texto()).includes('88 cm'));
 await aba('calendario');ok('calendário mostra os treinos extras',await js(`return document.querySelectorAll('.barras p').length===5`));await tela(320,568);await dorme(150);ok('calendário cabe na tela pequena',await cabe());await foto('t2-calendario-320');await aba('avaliacoes');ok('avaliações cabem na tela pequena',await cabe());await foto('t2-avaliacoes-320');await clic('.avaliacao');ok('avaliação cabe na tela pequena',await cabe());await clic('[data-acao=editar-avaliacao]');ok('formulário cabe na tela pequena',await js(`const f=document.querySelector('.folha');return f.scrollWidth<=f.clientWidth`));await foto('t2-form-320');await clic('[data-acao=fechar-modal]');await aba('dados');ok('conta cabe na tela pequena',await cabe());await foto('t2-conta-320');await tela(393);
 // Ajuda na Conta
 await naVez('ajuda');ok('ajuda abre',(await texto()).includes('Cadastrar o treino'));await js(`document.querySelectorAll('.topico')[4].open=true`);await dorme(80);await foto('t5-ajuda');await js(`document.querySelectorAll('.topico').forEach(t=>t.open=false);const g=[...document.querySelectorAll('.topico')].find(t=>t.textContent.includes('Percentual de gordura'));g.open=true;g.scrollIntoView({block:'center'})`);await dorme(80);ok('ajuda explica o % de gordura',(await texto()).includes('Faulkner'));await foto('t5-ajuda-gordura');await js(`window.scrollTo(0,0)`);await tela(320,568);await js(`document.querySelectorAll('.topico').forEach(t=>t.open=true)`);await dorme(100);ok('ajuda cabe na tela pequena',await cabe());await tela(393);await naVez('fechar-ajuda');ok('volta para a Conta',(await texto()).includes('Backup em arquivo'));
 // Cadastro antigo: converte e pede conferência
 await js(`const d=JSON.parse(localStorage.getItem('meu-treino-dados'));d.versao=3;d.treinos[1].exercicios=[{id:'v1',nome:'Rosca',series:'4',repeticoes:'12',carga:'14/14',obs:'',historico:[]},{id:'v2',nome:'Supino + Crucifixo',series:'3',repeticoes:'10',carga:'18-18/14-14',obs:'',historico:[]}];localStorage.setItem('meu-treino-dados',JSON.stringify(d))`);await recarrega(500);
 await aba('treinos');await clic('[data-acao=escolher-treino][data-id=B]');ok('cadastro antigo pede conferência',(await texto()).includes('3 exercícios do cadastro antigo precisam de conferência'));await foto('t5-conferir');
 await clic('.conferir');ok('mostra como estava',await js(`return document.querySelector('.conversao').innerText.includes('14/14')`));await foto('t5-conversao');await clic('[value=halter]');await salva();ok('conferido sai do aviso',(await texto()).includes('2 exercícios do cadastro antigo')&&(await dados()).treinos[1].exercicios[0].tipo==='halter');
 // Aparelho sem os recursos opcionais
 await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(navigator,'vibrate',{configurable:true,value:undefined});Object.defineProperty(navigator,'wakeLock',{configurable:true,value:undefined});window.AudioContext=undefined;window.webkitAudioContext=undefined;`});
 await aba('treinos');await recarrega(600);await clic('[data-acao=escolher-treino][data-id=A]');await clic('[data-acao=iniciar-treino]');await clic('[data-acao=descansar]');
 ok('funciona sem vibração, som e trava de tela',await visivel());await clic('[data-acao=parar-descanso]');ok('parar esconde o descanso',!await visivel());
 // Compartilhar o backup quando o toque "venceu"
 await aba('dados');await js(`window.n=0;navigator.canShare=()=>true;navigator.share=async()=>{if(!window.n++)throw new DOMException('x','NotAllowedError')}`);
 await clic('[data-acao=exportar]');await dorme(200);await clic('#guardar-backup');await dorme(200);ok('backup pede um toque novo',await js(`return window.n===2&&document.querySelector('#modal').hidden`));
 await aba('treinos');const baixos=await js(`return [...document.querySelectorAll('button,select,input')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<43).map(b=>b.outerHTML.slice(0,60))`);ok('botões com tamanho de dedo '+baixos,!baixos.length);
 // Dicas de treino
 await aba('treinos');await js(`const L=await import('./js/logica.js');const e=L.estadoInicial();const d=n=>L.somarDias(L.dataISO(new Date()),-n);L.definirFoco(e,'A','Peito e tríceps');
  for(const nome of ['Remada <b>x</b>','Rosca']){const x=L.adicionarExercicio(e,'A',{nome,series:'3',repeticoes:'10',carga:'30'});[9,6,3].forEach(n=>L.registrarFeito(x,d(n)))}
  localStorage.removeItem('meu-treino-andamento');localStorage.setItem('meu-treino-dados',JSON.stringify(e))`);await recarrega(600);await aba('treinos');
 const dicas=()=>js(`return document.querySelectorAll('.dica').length`);
 ok('mostra uma dica só, com o motivo',await dicas()===1&&(await texto()).includes('Pronto para evoluir')&&(await texto()).includes('Remada <b>x</b>: você cumpriu'));await foto('t7-dica');
 await tela(320,568);ok('dica cabe na tela pequena',await cabe()&&await js(`return [...document.querySelectorAll('.dica button')].every(b=>b.offsetHeight>=44)`));await tela(393);
 const antesDica=JSON.stringify((await dados()).treinos);
 await naVez('iniciar-treino');ok('sem dica durante o treino',await dicas()===0);await naVez('ver-ficha');ok('nem na ficha com o treino em andamento',await dicas()===0);await naVez('continuar-treino');await naVez('cancelar-treino');await naVez('aviso-sim');await dorme(150);
 await aba('dados');await js(`document.querySelector('[data-acao=alternar-dicas]').scrollIntoView({block:'center'})`);await dorme(80);await foto('t7-conta-dicas');await naVez('alternar-dicas');await aba('treinos');ok('desligar esconde a dica',await dicas()===0);await recarrega(600);await aba('treinos');ok('continua desligada ao reabrir',await dicas()===0);
 await aba('dados');await naVez('alternar-dicas');await aba('treinos');ok('ligar mostra de novo',await dicas()===1);
 await clic('[data-acao=responder-dica][data-id=nao]');ok('resposta anotada',(await aviso()).includes('demorar mais para voltar'));await naVez('aviso-nao');
 const depoisDica=await dados();ok('respondeu: some, guarda a resposta e não muda a ficha',await dicas()===0&&depoisDica.dicas.respostas[0].util===false&&JSON.stringify(depoisDica.treinos)===antesDica);
 console.log('erros inesperados:',erros);if(erros.length)process.exitCode=1;
}catch(e){console.log('FALHA',e);process.exitCode=1}finally{fechar()}
