import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const child=spawn('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', ['--headless','--disable-gpu','--no-first-run','--remote-debugging-port=9337','--user-data-dir='+mkdtempSync(join(tmpdir(),'kop-audit-')),'about:blank'],{windowsHide:true,stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws;
try {
 let tabs;
 for(let i=0;i<50;i++){try{tabs=await (await fetch('http://127.0.0.1:9337/json/list')).json();break}catch{await sleep(200)}}
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise(r=>ws.onopen=r);
 let id=0;const pending=new Map(); const errors=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(m.error):p.resolve(m.result)} else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text); else if(m.method==='Log.entryAdded' && m.params.entry.level==='error')errors.push(m.params.entry.text)};
 const send=(method,params={})=>new Promise((resolve,reject)=>{let n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}))});
 const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
 await send('Runtime.enable');await send('Page.enable');await send('Log.enable');


 await send('Page.navigate',{url:'http://localhost:3100/admin'});await sleep(1200);
 for(let i=0;i<4;i++){await evaluate("document.querySelector('.keys button:nth-child(8)')?.click()");await sleep(120);}
 await sleep(900);
 await evaluate("[...document.querySelectorAll('.sidebar nav button')].find(b=>b.textContent==='Reservasi & WA')?.click()");
 await sleep(300);
 const tab=await (await fetch('http://127.0.0.1:9337/json/new?http://localhost:3100',{method:'PUT'})).json();
 const other=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>other.onopen=r);
 let k=0;const q=new Map();other.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){q.get(m.id)?.(m.result);q.delete(m.id)}};
 const call=(method,params)=>new Promise(resolve=>{let id=++k;q.set(id,resolve);other.send(JSON.stringify({id,method,params}))});
 await sleep(1200);
 const before=await evaluate("document.querySelector('.box .row button:last-child')?.textContent");
 await evaluate("document.querySelector('.box .row button:last-child')?.click()");
 await sleep(700);
 const result=await call('Runtime.evaluate',{expression:"JSON.parse(localStorage.getItem('rok_admin_state_v1')).slotOverrides",returnByValue:true});
 console.log('cross-tab stored overrides',JSON.stringify(result.result.value));
 console.log('public runtime', (await call('Runtime.evaluate',{expression:"document.querySelector('#heroTitle')?.textContent",returnByValue:true})).result.value);
 console.log('public slot', (await call('Runtime.evaluate',{expression:"[...document.querySelectorAll('#timePills button')].find(b=>b.textContent.includes('20:30'))?.outerHTML",returnByValue:true})).result.value); other.close();
 console.log('errors',errors);

} finally {ws?.close();child.kill()}

