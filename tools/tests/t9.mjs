// Admin outside any club sees every club's matches (club name + filter). Emulators db 9000, auth 9099; site on 8765. PW=playwright
import {createRequire} from 'module';const require=createRequire(import.meta.url);
import fs from 'fs';
const {chromium}=require(process.env.PW||'playwright');
const FBDIR=process.env.HOME+'/emu/node_modules/firebase/';
const NS='?ns=demo-rugby',DBU='http://127.0.0.1:9000/',H={Authorization:'Bearer owner'};
const AUTH='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake';
const mk=async e=>(await (await fetch(AUTH,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:e,password:'secret1',returnSecureToken:true})})).json()).localId;
const put=(p,v)=>fetch(DBU+p+'.json'+NS,{method:'PUT',headers:H,body:JSON.stringify(v)});
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-rugby/accounts',{method:'DELETE'});await put('',null);
await fetch(DBU+'.settings/rules.json'+NS,{method:'PUT',headers:H,body:fs.readFileSync('database.rules.json')});
const ADM=await mk('admin@x.it'),S1=await mk('s1@x.it'),S2=await mk('s2@x.it');
await put('admins/'+ADM,true);
for(const [c,n,u,e] of [['c1','Rugby Rho',S1,'s1@x.it'],['c2','Altro Club',S2,'s2@x.it']]){await put('clubs/'+c,{name:n,at:1});await put('users/'+u,{email:e,at:1,club:c});await put('members/'+c+'/'+u,{role:'staff',email:e})}
const b=await chromium.launch();const errs=[];
async function user(name){
  const ctx=await b.newContext({viewport:{width:390,height:850}});
  await ctx.route(/gstatic\.com\/firebasejs\/[\d.]+\/(firebase-\w+\.js)$/,r=>{const f=r.request().url().match(/(firebase-\w+\.js)$/)[1];r.fulfill({contentType:'text/javascript',body:fs.readFileSync(FBDIR+f,'utf8')})});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:`window.FB_CONFIG={apiKey:'fake',authDomain:'demo-rugby.firebaseapp.com',projectId:'demo-rugby',databaseURL:'https://demo-rugby.firebaseio.com',emu:{db:9000,auth:9099}}`}));
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e));await p.goto('http://localhost:8765/');return p;
}
async function login(p,e){await p.waitForSelector('#gate #lgE');await p.fill('#lgE',e);await p.fill('#lgP','secret1');await p.click('[data-a="login"]');await p.waitForTimeout(2000)}
const homeTxt=async p=>(await p.innerText('#home .hl')).replace(/\s*\n+\s*/g,' | ');
async function match(p,team){await p.click('[data-a="newm"]');await p.waitForTimeout(300);await p.fill('#inH',team);await p.click('[data-a="begin"]');await p.waitForTimeout(400);
  await p.locator('button.ev',{hasText:'Meta'}).first().click();await p.waitForTimeout(300);
  for(let k=0;k<2;k++){await p.click('#endHalf');await p.waitForTimeout(300);const ok=p.locator('#ov.show #sheet [data-a="ok"]');if(await ok.count())await ok.click();await p.waitForTimeout(500)}
  await p.waitForTimeout(2500);}
const s1=await user('S1');await login(s1,'s1@x.it');await match(s1,'Rho');
const s2=await user('S2');await login(s2,'s2@x.it');await match(s2,'Altri');
const ad=await user('ADMIN');await login(ad,'admin@x.it');await ad.waitForTimeout(1500);
const t=await homeTxt(ad);console.log('ADMIN home:',t);
const ok1=t.includes('Rho')&&t.includes('Altri')&&t.includes('Rugby Rho ·')&&t.includes('Tutti i club');
await ad.locator('[data-hcl="c1"]').click();await ad.waitForTimeout(300);const t2=await homeTxt(ad);console.log('filter Rugby Rho:',t2);
const ok2=t2.includes('Rho')&&!t2.includes('Altri');
await ad.screenshot({path:'/tmp/admin_home.png'});
// a club created later is followed too
await put('clubs/c3',{name:'Terzo',at:1});{const m=Object.values(await (await fetch(DBU+'matches/c1.json'+NS,{headers:H})).json())[0];const r=JSON.parse(m.s);r.id='x1';r.d.n.h='Terzi';await put('matches/c3/x1',{...m,s:JSON.stringify(r)})}
await ad.locator('[data-hcl=""]').click();await ad.waitForTimeout(1500);const t3=await homeTxt(ad);console.log('after new club:',t3);
// staff of c1 still sees only own club and no filter
await s1.reload();await s1.waitForTimeout(2500);const t4=await homeTxt(s1);console.log('S1 home:',t4);
const ok3=t3.includes('Terzo ·')&&t3.includes('Terzi'),ok4=!t4.includes('Altri')&&!t4.includes('Tutti i club');
console.log('RESULT',{ok1,ok2,ok3,ok4},'ERR',errs);await b.close();
