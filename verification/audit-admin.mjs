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

 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'http://localhost:3100/admin'});await sleep(1400);
 console.log('gate',await evaluate("document.body.innerText.includes('The Ledger')"));
 await evaluate("[...document.querySelectorAll('.keys button')].filter(b=>b.textContent==='8').forEach(b=>{b.click()})"); 
 for(let i=0;i<4;i++){await evaluate("document.querySelector('.keys button:nth-child(8)')?.click()");await sleep(120);}
 await sleep(1000);
 console.log('overview',await evaluate("document.body.innerText.includes('Dapur & Kasir')"));
 for(const label of ['Pesanan Live','Reservasi & WA','Denah Meja','Manajemen Menu','Buku Laporan']){
  await evaluate("[...document.querySelectorAll('.sidebar nav button')].find(b=>b.textContent==="+JSON.stringify(label)+")?.click()");
  await sleep(250);console.log(label,await evaluate("document.querySelector('.panel h1')?.textContent"));
 }
 console.log('errors',errors);

} finally {ws?.close();child.kill()}
