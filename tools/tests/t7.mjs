// End-to-end club test against Firebase emulators (db 9000, auth 9099). Serve ~/site on 8765.
import {createRequire} from 'module';const require=createRequire(import.meta.url);
import fs from 'fs';
const {chromium}=require(process.env.PW);
const FBDIR=process.env.HOME+'/emu/node_modules/firebase/';
const AUTH='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake';
const mk=async e=>(await (await fetch(AUTH,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:e,password:'secret1',returnSecureToken:true})})).json()).localId;
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
const errs=[];
async function user(name,w=390){
  const ctx=await b.newContext({viewport:{width:w,height:850}});
  await ctx.route(/gstatic\.com\/firebasejs\/[\d.]+\/(firebase-\w+\.js)$/,r=>{const f=r.request().url().match(/(firebase-\w+\.js)$/)[1];r.fulfill({contentType:'text/javascript',body:fs.readFileSync(FBDIR+f,'utf8').replaceAll('/firebasejs/12.19.0/','/firebasejs/12.0.0/')})});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:`window.FB_CONFIG={apiKey:'fake',authDomain:'demo-rugby.firebaseapp.com',projectId:'demo-rugby',databaseURL:'https://demo-rugby.firebaseio.com',emu:{db:9000,auth:9099}}`}));
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(name,'console:',m.text().slice(0,200))});p.on('requestfailed',r=>console.log(name,'reqfail',r.url().slice(0,120)));
  await p.goto('http://localhost:8765/');await p.waitForTimeout(1200);
  return p;
}
const sheetTxt=async p=>(await p.innerText('#sheet')).replace(/\s*\n+\s*/g,' | ');
const nu=await user('NEW');await nu.waitForSelector('#gate #lgE');
await nu.screenshot({path:'/tmp/gate_phone.png'});
await nu.keyboard.press('Space');
await nu.mouse.click(195,150);await nu.waitForTimeout(300);
console.log('anon scr track?',await nu.evaluate(()=>document.body.className));
console.log('anon gstatic data read matches:',await nu.evaluate(async()=>(await fetch('http://127.0.0.1:9000/matches.json?ns=demo-rugby')).status));
await nu.click('#gate [data-a="aregister"]');await nu.fill('#gate #lgE','nuovo'+Date.now()+'@x.it');await nu.fill('#gate #lgP','secret1');await nu.click('#gate [data-a="signup"]');await nu.waitForTimeout(2500);
console.log('after signup gate hidden:',await nu.locator('#gate').isHidden(),'| sheet:',(await sheetTxt(nu)).slice(0,120));
await nu.keyboard.press('Escape');await nu.click('.htop [data-a="alogin"]');await nu.waitForTimeout(300);await nu.click('[data-a="logout"]');await nu.waitForTimeout(1500);
console.log('after logout gate visible:',await nu.locator('#gate').isVisible(),'| form:',await nu.locator('#gate #lgE').isVisible());
// staff starts a live, anonymous spectator opens link
const an=await user('AN');await an.fill('#gate #lgE','an@x.it');await an.fill('#gate #lgP','secret1');await an.click('#gate [data-a="login"]');await an.waitForTimeout(2500);
await an.click('[data-a="newm"]');await an.waitForTimeout(300);await an.fill('#inH','Leoni');await an.click('[data-a="begin"]');await an.waitForTimeout(500);
await an.evaluate(()=>{navigator.share=undefined;navigator.clipboard.writeText=async t=>{window.__c=t}});await an.click('#qShare');await an.waitForTimeout(2000);let txt='';
const lk=await an.evaluate(()=>(window.__c||'')+' '+((document.getElementById('lnk')||{}).value||''));const m=lk.match(/#live-([a-z0-9]{6,16})/);console.log('live code:',m&&m[1],'| sheet:',txt.slice(0,100));
if(m){const sp=await user('SPEC');await sp.goto('http://localhost:8765/#live-'+m[1]);await sp.reload();await sp.waitForTimeout(3000);
console.log('spectator gate hidden:',await sp.locator('#gate').isHidden(),'| board:',(await sp.innerText('body')).replace(/\s*\n+\s*/g,' | ').slice(0,200));
await sp.screenshot({path:'/tmp/spec.png'});}
console.log('ERR',JSON.stringify(errs));await b.close();
