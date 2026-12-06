// Browser simulations and structural checks, not a substitute for inbox renders.
// Requires Node 22+ (WebSocket), Chrome, and the preview HTTP server on port 8766.
const fs=require('fs'),path=require('path'),{spawn}=require('child_process'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'output/order-email-redesign');
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--no-sandbox','--disable-gpu','--remote-debugging-port=9227','--user-data-dir=/tmp/muse-order-cdp','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function inspect(){
 const rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number);
 const lum=c=>c.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);
 const issues=[];let textNodes=0;
 for(const el of document.body.querySelectorAll('*')){
  if(['STYLE','SCRIPT'].includes(el.tagName)||!el.getClientRects().length)continue;
  const own=[...el.childNodes].filter(x=>x.nodeType===3).map(x=>x.textContent).join('').trim();
  if(!own||el.closest('[style*="max-height:0"], [style*="display:none"], [style*="display: none"]'))continue;
  const cs=getComputedStyle(el);if(cs.visibility==='hidden')continue;
  const fg=rgb(cs.color);let bg=[255,255,255],node=el;
  while(node){const c=rgb(getComputedStyle(node).backgroundColor);if(c.length===3||c[3]===1){bg=c;break}node=node.parentElement}
  const a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const large=parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.66&&parseInt(cs.fontWeight)>=700);
  textNodes++;
  if(ratio<(large?3:4.5)-.02)issues.push({text:own.slice(0,75),ratio:+ratio.toFixed(2),fg:cs.color,bg:bg.slice(0,3)});
 }
 return {viewport:innerWidth,scroll:document.documentElement.scrollWidth,textNodes,contrastIssues:issues};
}
(async()=>{let tabs;for(let i=0;i<50;i++){try{tabs=await(await fetch('http://127.0.0.1:9227/json')).json();break}catch{await sleep(200)}}const ws=new WebSocket(tabs.find(x=>x.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let seq=0;const pending=new Map();ws.onmessage=e=>{const x=JSON.parse(e.data);if(pending.has(x.id)){const p=pending.get(x.id);pending.delete(x.id);x.error?p.reject(Error(JSON.stringify(x.error))):p.resolve(x.result)}};
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))});
 const evaluate=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
 await call('Page.enable');const results=[];const names=JSON.parse(fs.readFileSync(dir+'/verification.json')).map(x=>x.name);
 const profiles=[{name:'light',dark:false},{name:'dark',dark:true},{name:'light-fallback-images-off',dark:false,fallback:true},{name:'dark-fallback-images-off',dark:true,fallback:true},{name:'outlook-dark-hook',dark:false,hook:true},{name:'no-head-css',dark:false,noCss:true},{name:'light-enlarged-text',dark:false,enlarged:true},{name:'dark-enlarged-text',dark:true,enlarged:true}];
 for(const profile of profiles){await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:profile.dark?'dark':'light'}]});for(const width of profile.noCss?[320]:profile.enlarged?[600,320]:[600,375,320]){
 await call('Emulation.setDeviceMetricsOverride',{width,height:1200,deviceScaleFactor:1,mobile:true});
 for(const name of profile.enlarged?names.filter(n=>['confirmation-standard','confirmation-muse-pay','confirmation-mixed','preparing-standard','shipped-partial','stress-long-content'].includes(n)):names){
  await call('Page.navigate',{url:`http://127.0.0.1:8766/output/order-email-redesign/${name}.html`});
  await sleep(70);await evaluate('document.fonts.ready.then(()=>true)');
  if(profile.fallback)await evaluate(`(()=>{const s=document.createElement('style');s.textContent='*{font-family:Arial,Helvetica,sans-serif!important}';document.head.appendChild(s);document.querySelectorAll('img').forEach(img=>{img.src='data:image/png;base64,invalid'})})()`);
  if(profile.hook)await evaluate(`document.documentElement.setAttribute('data-ogsc','')`);
  if(profile.noCss)await evaluate(`document.querySelectorAll('style,link[rel=stylesheet]').forEach(x=>x.remove())`);
  if(profile.enlarged)await evaluate(`(()=>{const styles=[...document.body.querySelectorAll('p,h1,h2,a,span,strong,td')].map(el=>({el,size:parseFloat(getComputedStyle(el).fontSize),line:parseFloat(getComputedStyle(el).lineHeight)}));for(const {el,size,line} of styles){el.style.fontSize=size*2+'px';if(Number.isFinite(line))el.style.lineHeight=line*2+'px'}})()`);
  const result=await evaluate('('+inspect.toString()+')()');results.push({name,profile:profile.name,width,...result});
  if(width===375&&['confirmation-standard','confirmation-muse-pay','shipped-partial'].includes(name)&&['dark','light'].includes(profile.name)){const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(`${dir}/${name}-${profile.name}.png`,Buffer.from(shot.data,'base64'))}
 }
 }
 console.log('Checked '+profile.name);
 }
 fs.writeFileSync(dir+'/compatibility-verification.json',JSON.stringify(results,null,2));
 const overflow=results.filter(x=>x.scroll>x.width+1),contrast=results.filter(x=>x.contrastIssues.length);
 console.log(JSON.stringify({checks:results.length,overflow,contrast},null,2));
 ws.close();chrome.kill();assert.equal(overflow.length,0,'Horizontal overflow');assert.equal(contrast.length,0,'Text contrast');
})().catch(e=>{console.error(e);chrome.kill();process.exitCode=1});
