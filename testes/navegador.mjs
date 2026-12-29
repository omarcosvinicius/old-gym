// Base dos testes de tela e do "npm run celular": sobe o app, a nuvem simulada e um Chrome separado do seu.
// Usa três portas seguidas, para dois testes rodarem ao mesmo tempo.
import http from 'node:http'; import {spawn} from 'node:child_process'; import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os'; import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const R=fileURLToPath(new URL('../',import.meta.url));
const dorme=ms=>new Promise(o=>setTimeout(o,ms));
const escutar=(s,porta)=>new Promise((o,erro)=>s.once('error',erro).listen(porta,'127.0.0.1',o)); // só neste computador

// App na porta, nuvem simulada na porta+1. O js/config.js real nunca é entregue: nada chega ao Supabase.
// semCopia: não entrega o sw.js, para o F5 mostrar sempre o código atual.
export async function servir(porta,{semCopia=false}={}){
const {criarServidor}=await import('./servidor_simulado.mjs');
const srv=criarServidor(); const API=`http://localhost:${porta+1}`;
const nuvem=http.createServer(async(q,r)=>{const h={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*, authorization','Access-Control-Allow-Methods':'*'};
 if(q.method==='OPTIONS'){r.writeHead(204,h);return r.end()}
 let b='';for await(const c of q)b+=c;
 try{const x=await srv.fetch(API+q.url,{method:q.method,body:b||undefined,headers:{apikey:q.headers.apikey,Authorization:q.headers.authorization}});r.writeHead(x.status,h);r.end(await x.text())}catch{q.socket.destroy()}});
const T={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',svg:'image/svg+xml',webp:'image/webp',webmanifest:'application/manifest+json'};
const app=http.createServer((q,r)=>{let p=q.url.split('?')[0].slice(1)||'index.html';try{if(semCopia&&p==='sw.js')throw 0;let d=readFileSync(R+p);
 if(p==='js/config.js')d=`export const SUPABASE_URL='${API}';export const SUPABASE_CHAVE='k';`;
 if(p==='index.html')d=String(d).replace(/connect-src [^;]*;/,`connect-src 'self' ${API};`);
 r.writeHead(200,{'Content-Type':T[p.split('.').pop()],'Cache-Control':'no-store'});r.end(d)}catch{r.writeHead(404);r.end()}});
await escutar(nuvem,porta+1);await escutar(app,porta);
return {srv,parar:()=>{for(const s of [app,nuvem]){s.close();s.closeAllConnections()}}};
}

// Abre o Chrome com um perfil temporário e controla a página pela porta de depuração.
export async function abrirChrome(porta,opcoes){
const perfil=mkdtempSync(join(tmpdir(),'meu-treino-'));
const ch=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',[`--remote-debugging-port=${porta}`,`--user-data-dir=${perfil}`,'--no-first-run',...opcoes],{stdio:'ignore'});
let alvo,falha;ch.on('error',e=>falha=e);
for(let i=0;i<100&&!alvo&&!falha;i++){await dorme(300);try{alvo=(await(await fetch(`http://127.0.0.1:${porta}/json`)).json()).find(t=>t.type==='page')}catch{}}
if(!alvo){ch.kill();throw falha??Error('o Chrome não abriu')}
const ws=new WebSocket(alvo.webSocketDebuggerUrl);await new Promise(o=>ws.onopen=o);let n=0;const esp={},erros=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)esp[m.id](m.result??m.error);
 if(m.method==='Runtime.exceptionThrown')erros.push(m.params.exceptionDetails.exception?.description);
 // Recarregar no meio do download do ícone gera um aviso; quem confere os ícones de verdade é o tela_abertura.mjs.
 if(m.method==='Log.entryAdded'&&m.params.entry.level==='error'&&!/icon from the Manifest/.test(m.params.entry.text))erros.push(m.params.entry.text+' '+(m.params.entry.url??''));
 if(m.method==='Page.javascriptDialogOpening'){erros.push('janela do navegador: '+m.params.message); // o app usa as próprias
  cmd('Page.handleJavaScriptDialog',{accept:true})}};
// O Chrome pode perder a resposta de um comando quando a página recarrega: melhor falhar do que esperar para sempre.
const cmd=(method,params={})=>new Promise((o,erro)=>{const t=setTimeout(()=>erro(Error('o Chrome não respondeu em 15 s: '+(params.expression??method).slice(0,300))),15000);esp[++n]=r=>{clearTimeout(t);o(r)};ws.send(JSON.stringify({id:n,method,params}))});
const js=async x=>{const r=await cmd('Runtime.evaluate',{expression:`(async()=>{${x}})()`,awaitPromise:true,returnByValue:true});if(!r.result)throw Error(r.message);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception.description);return r.result.value};
return {ch,perfil,cmd,js,erros};
}

export async function esperarApp(ch,js){
for(const ate=Date.now()+20000;!await js("return location.protocol==='http:'&&!!document.querySelector('#conteudo')?.children.length").catch(()=>false);await dorme(100))if(Date.now()>ate){ch.kill();throw Error('o app não abriu no Chrome')}
}

// Primeiro acesso na nuvem simulada, sem passar pelas telas. Vale depois de recarregar a página.
export const CONTA={email:'eu@teste.invalid',senha:'cavalo bateria grampo'};
export const entrarNaConta=js=>js(`const [N,K,C]=await Promise.all(['nuvem','conta','config'].map(m=>import('./js/'+m+'.js')));
 const cliente=N.criarCliente({url:C.SUPABASE_URL,chave:C.SUPABASE_CHAVE,armazem:localStorage});
 await K.criarConta({cliente,cofre:K.criarCofre()}).primeiroAcesso('${CONTA.email}','certa','${CONTA.senha}')`);

// logado: false = para na tela de entrar, como quem abre o app pela primeira vez.
export async function abrirApp(porta,{logado=true}={}){
const S=R+'previa';mkdirSync(S,{recursive:true});
const {srv}=await servir(porta);
const {ch,cmd,js,erros}=await abrirChrome(porta+2,['--headless=new','--window-size=500,900',`http://localhost:${porta}/`]);
// A foto é da tela do app: pula a abertura, se ela ainda estiver aberta.
const foto=async f=>{await js(`const a=document.querySelector('#abertura');a?.click();while(a?.isConnected)await new Promise(o=>setTimeout(o,50))`);writeFileSync(`${S}/${f}.png`,Buffer.from((await cmd('Page.captureScreenshot')).data,'base64'))};
const ok=(t,c)=>{console.log(c?'OK  ':'FALHA',t);if(!c)process.exitCode=1};
for(const d of ['Runtime','Log','Page'])await cmd(d+'.enable');
const clic=a=>js(`document.querySelector('${a}').click()`), aba=a=>clic(`[data-aba=${a}]`), texto=()=>js(`return document.querySelector('#conteudo').innerText`);

// Só começa com o app aberto: com dois testes juntos, o Chrome demora mais para carregar.
await esperarApp(ch,js);
const inicio=await js(`return document.querySelector('#conteudo').innerText`);
if(logado)await entrarNaConta(js);
// Recarrega e espera o app novo ficar pronto, em vez de confiar em um tempo fixo; depois aguarda mais "ms".
const recarrega=async(ms=0)=>{await js('window.paginaVelha=true');await cmd('Page.reload');
 for(const ate=Date.now()+20000;!await js("return !window.paginaVelha&&document.readyState==='complete'&&!!document.querySelector('#conteudo')?.children.length").catch(()=>false);await dorme(30))if(Date.now()>ate)throw Error('o app não abriu de novo');
 await dorme(ms)};
const fechar=()=>{ch.kill();setTimeout(()=>process.exit(),500)};
return {inicio,srv,dorme,erros,cmd,recarrega,js,foto,ok,clic,aba,texto,fechar};
}
