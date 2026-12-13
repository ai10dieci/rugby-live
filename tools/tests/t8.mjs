// Live viewers e2e on emulators (db 9000, auth 9099); site served on 8765.
import {createRequire} from 'module';const require=createRequire(import.meta.url);
import fs from 'fs';
const {chromium}=require('playwright');
const FBDIR=process.env.HOME+'/emu/node_modules/firebase/';
const NS='?ns=demo-rugby',DBU='http://127.0.0.1:9000/';
const AUTH='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake';
const adm=(p,v)=>fetch(DBU+p+'.json'+NS,{method:'PUT',headers:{Authorization:'Bearer owner'},body:JSON.stringify(v)});
const rd=async p=>(await fetch(DBU+p+'.json'+NS,{headers:{Authorization:'Bearer owner'}})).json();
const em='tr'+Date.now()+'@x.it';
const uid=(await (await fetch(AUTH,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:em,password:'secret1',returnSecureToken:true})})).json()).localId;
await adm('clubs/c1',{name:'Club Uno',at:1});await adm('users/'+uid,{email:em,at:1,club:'c1'});await adm('members/c1/'+uid,{role:'staff',email:em});
const b=await chromium.launch();const errs=[];
async function ctxp(name,w=390){
  const ctx=await b.newContext({viewport:{width:w,height:850},deviceScaleFactor:2});
  await ctx.route(/gstatic\.com\/firebasejs\/[\d.]+\/(firebase-\w+\.js)$/,r=>{const f=r.request().url().match(/(firebase-\w+\.js)$/)[1];r.fulfill({contentType:'text/javascript',body:fs.readFileSync(FBDIR+f,'utf8')})});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:`window.FB_CONFIG={apiKey:'fake',authDomain:'demo-rugby.firebaseapp.com',projectId:'demo-rugby',databaseURL:'https://demo-rugby.firebaseio.com',emu:{db:9000,auth:9099}}`}));
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e));
  return {ctx,p};
}
const {p:tr}=await ctxp('TR');await tr.goto('http://localhost:8765/');await tr.waitForSelector('#gate #lgE');
await tr.fill('#gate #lgE',em);await tr.fill('#gate #lgP','secret1');await tr.click('#gate [data-a="login"]');await tr.waitForTimeout(2500);
await tr.click('[data-a="newm"]');await tr.waitForTimeout(300);await tr.fill('#inH','Leoni');await tr.click('[data-a="begin"]');await tr.waitForTimeout(500);
await tr.evaluate(()=>{navigator.share=undefined;navigator.clipboard.writeText=async t=>{window.__c=t}});
await tr.click('#qShare');await tr.waitForTimeout(2000);
const code=(await tr.evaluate(()=>window.__c||'')).match(/#live-([a-z0-9]+)/)[1];console.log('code',code);
await tr.keyboard.press('Escape');
console.log('badge before:',await tr.innerText('#vwc'));
const s1=await ctxp('S1');await s1.p.goto('http://localhost:8765/#live-'+code);await s1.p.waitForTimeout(2500);
const s2=await ctxp('S2');await s2.p.goto('http://localhost:8765/#live-'+code);await s2.p.waitForTimeout(2500);
await s2.p.reload();await s2.p.waitForTimeout(2500);
console.log('spectator sees counter?',await s1.p.locator('#vwc').isVisible(),'| text:',(await s1.p.innerText('body')).includes('visualizzazioni'));
console.log('spectator REST read stats:',(await s1.p.evaluate(async c=>(await fetch('http://127.0.0.1:9000/livestats/'+c+'.json?ns=demo-rugby')).status,code)));
await tr.waitForTimeout(4000);
console.log('badge 2 viewers (one reloaded):',JSON.stringify(await tr.innerText('#vwc')));
await tr.screenshot({path:'/tmp/board.png',clip:{x:0,y:0,width:390,height:260}});
await s1.ctx.close();await tr.waitForTimeout(2500);
console.log('badge after one left:',JSON.stringify(await tr.innerText('#vwc')));
await tr.click('#qShare');await tr.waitForTimeout(800);
console.log('sheet:',(await tr.innerText('#vwbox')).replace(/\s+/g,' '));
await tr.screenshot({path:'/tmp/sheet.png'});
await tr.keyboard.press('Escape');
const w=await ctxp('W',1280);

await tr.waitForTimeout(2000);
const ms=await rd('matches/c1');console.log('synced vw:',Object.values(ms||{}).map(m=>JSON.parse(m.s).vw));
console.log('ERR',JSON.stringify(errs));await b.close();
