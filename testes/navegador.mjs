// Base dos testes de tela: sobe o app, a nuvem simulada e um Chrome só para o teste.
// Usa três portas seguidas, para dois testes rodarem ao mesmo tempo.
import http from 'node:http'; import {spawn} from 'node:child_process'; import {readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os'; import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
export async function abrirApp(porta){
const R=fileURLToPath(new URL('../',import.meta.url)), S=R+'previa';mkdirSync(S,{recursive:true});
const perfil=mkdtempSync(join(tmpdir(),'meu-treino-'));
const {criarServidor}=await import('./servidor_simulado.mjs');
const srv=criarServidor(); const API=`http://localhost:${porta+1}`;
http.createServer(async(q,r)=>{const h={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*, authorization','Access-Control-Allow-Methods':'*'};
 if(q.method==='OPTIONS'){r.writeHead(204,h);return r.end()}
 let b='';for await(const c of q)b+=c;
 try{const x=await srv.fetch(API+q.url,{method:q.method,body:b||undefined,headers:{apikey:q.headers.apikey,Authorization:q.headers.authorization}});r.writeHead(x.status,h);r.end(await x.text())}catch{q.socket.destroy()}}).listen(porta+1);
const T={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',webmanifest:'application/manifest+json'};
http.createServer((q,r)=>{let p=q.url.split('?')[0].slice(1)||'index.html';try{let d=readFileSync(R+p);
 if(p==='js/config.js')d=`export const SUPABASE_URL='${API}';export const SUPABASE_CHAVE='k';`;
 if(p==='index.html')d=String(d).replace(/connect-src [^;]*;/,`connect-src 'self' ${API};`);
 r.writeHead(200,{'Content-Type':T[p.split('.').pop()]});r.end(d)}catch{r.writeHead(404);r.end()}}).listen(porta);
const ch=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new',`--remote-debugging-port=${porta+2}`,`--user-data-dir=${perfil}`,'--window-size=500,900','--no-first-run',`http://localhost:${porta}/`],{stdio:'ignore'});
const dorme=ms=>new Promise(o=>setTimeout(o,ms)); let alvo;
for(let i=0;i<40&&!alvo;i++){await dorme(300);try{alvo=(await(await fetch(`http://127.0.0.1:${porta+2}/json`)).json()).find(t=>t.type==='page')}catch{}}
const ws=new WebSocket(alvo.webSocketDebuggerUrl);await new Promise(o=>ws.onopen=o);let n=0;const esp={},erros=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)esp[m.id](m.result??m.error);
 if(m.method==='Runtime.exceptionThrown')erros.push(m.params.exceptionDetails.exception?.description);
 if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')erros.push(m.params.entry.text+' '+(m.params.entry.url??''));
 if(m.method==='Page.javascriptDialogOpening'){console.log('  dialogo:',m.params.message);cmd('Page.handleJavaScriptDialog',{accept:true})}};
const cmd=(method,params={})=>new Promise(o=>{esp[++n]=o;ws.send(JSON.stringify({id:n,method,params}))});
const js=async x=>{const r=await cmd('Runtime.evaluate',{expression:`(async()=>{${x}})()`,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception.description);return r.result.value};
const foto=async f=>writeFileSync(`${S}/${f}.png`,Buffer.from((await cmd('Page.captureScreenshot')).data,'base64'));
const ok=(t,c)=>{console.log(c?'OK  ':'FALHA',t);if(!c)process.exitCode=1};
for(const d of ['Runtime','Log','Page'])await cmd(d+'.enable');
const clic=a=>js(`document.querySelector('${a}').click()`), aba=a=>clic(`[data-aba=${a}]`), texto=()=>js(`return document.querySelector('#conteudo').innerText`);

// Só começa com o app aberto: com dois testes juntos, o Chrome demora mais para carregar.
for(const ate=Date.now()+20000;!await js("return location.protocol==='http:'&&!!document.querySelector('#conteudo')?.children.length").catch(()=>false);await dorme(100))if(Date.now()>ate){ch.kill();throw Error('o app não abriu no Chrome')}
const fechar=()=>{ch.kill();setTimeout(()=>process.exit(),500)};
return {srv,dorme,erros,cmd,js,foto,ok,clic,aba,texto,fechar};
}
