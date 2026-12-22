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
 for(const [width,height] of [[1920,1080],[1440,900],[1024,768],[768,1024],[390,844],[320,740]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:'http://localhost:3100'});await sleep(1400);
  await evaluate("document.querySelector('#heroNext')?.click()");await sleep(1100);
  const info=await evaluate("(()=>{const rect=s=>{const r=document.querySelector(s)?.getBoundingClientRect();return r&&[r.x,r.y,r.width,r.height].map(Math.round)};return {viewport:[innerWidth,innerHeight],scrollWidth:document.documentElement.scrollWidth,tone:document.querySelector('#siteNav')?.dataset.tone,title:rect('.hero-title'),copy:rect('.hero-copy'),wheel:rect('.turntable-stage'),nav:rect('.nav-links'),broken:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src')),actions:[...document.querySelectorAll('.hero-actions button')].map(b=>({text:b.textContent.trim(),right:Math.round(b.getBoundingClientRect().right)}))}})()");
  console.log(JSON.stringify({info,errors:errors.splice(0)}));
 }
} finally {ws?.close();child.kill()}
