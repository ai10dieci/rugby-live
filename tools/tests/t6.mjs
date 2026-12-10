// End-to-end club test against Firebase emulators (db 9000, auth 9099). Serve ~/site on 8765.
import {createRequire} from 'module';const require=createRequire(import.meta.url);
import fs from 'fs';
const {chromium}=require(process.env.PW);
const FBDIR=process.env.HOME+'/emu/node_modules/firebase/';
const AUTH='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake';
const mk=async e=>(await (await fetch(AUTH,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:e,password:'secret1',returnSecureToken:true})})).json()).localId;
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-rugby/accounts',{method:'DELETE'});await fetch('http://127.0.0.1:9000/.json?ns=demo-rugby',{method:'PUT',headers:{Authorization:'Bearer owner'},body:'null'});
const ADM=await mk('admin@x.it');await mk('an@x.it');await mk('st@x.it');await mk('coach@x.it');
await fetch(`http://127.0.0.1:9000/admins/${ADM}.json?ns=demo-rugby`,{method:'PUT',headers:{Authorization:'Bearer owner'},body:'true'});
await fetch('http://127.0.0.1:9000/.settings/rules.json?ns=demo-rugby',{method:'PUT',headers:{Authorization:'Bearer owner'},body:fs.readFileSync(process.env.HOME+'/site/database.rules.json')});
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
async function login(p,email){await p.waitForSelector('#gate #lgE');console.log('GATE',email,(await p.locator('#gate').innerText()).replace(/\n+/g,' | ').slice(0,260),'| home visible:',await p.locator('.htop').isVisible(),'| click blocked:',await p.evaluate(()=>{const b=document.querySelector('[data-a=newm]');return document.body.classList.contains('gated')}));await p.fill('#lgE',email);await p.fill('#lgP','secret1');await p.click('[data-a="login"]');await p.waitForTimeout(1500)}
async function account(p){await p.click('.htop [data-a="alogin"]');await p.waitForTimeout(400)}
const btn=(p,text)=>p.locator('#sheet button',{hasText:text}).first().click();
const homeTxt=async p=>(await p.innerText('#home')).replace(/\s*\n+\s*/g,' | ');

const ad=await user('ADMIN',1280);await ad.screenshot({path:'/tmp/home_btn.png',clip:{x:900,y:0,width:380,height:120}});await login(ad,'admin@x.it');
console.log('after login sheet:',await ad.evaluate(()=>document.getElementById('ov').className+' '+document.getElementById('sheet').innerText.replace(/\n+/g,' | ').slice(0,400)));await ad.evaluate(()=>closeSheet&&0).catch(()=>{});
await account(ad);console.log('ADMIN acct:',await sheetTxt(ad));
await btn(ad,'Gestisci i club');await ad.waitForTimeout(500);await ad.fill('#clN','Club Test');await btn(ad,'Crea club');await ad.waitForTimeout(800);
await btn(ad,'Entra in questo club');await ad.waitForTimeout(1200);console.log('ADMIN club:',await sheetTxt(ad));

const an=await user('ANALYST');await login(an,'an@x.it');await an.waitForTimeout(500);console.log('AN pick:',await sheetTxt(an));
await btn(an,'Club Test');await an.waitForTimeout(500);await btn(an,'Staff');await an.waitForTimeout(1200);console.log('AN pending:',await sheetTxt(an));
const st=await user('STAFF');await login(st,'st@x.it');await st.waitForTimeout(500);await btn(st,'Club Test');await st.waitForTimeout(500);await btn(st,'Staff');await st.waitForTimeout(1000);

await ad.click('[data-a="cancel"]');await account(ad);await btn(ad,'Gestisci i club');await ad.waitForTimeout(500);await btn(ad,'Club Test');await ad.waitForTimeout(800);
console.log('ADMIN requests:',await sheetTxt(ad));
console.log('ADMIN header:',await ad.innerText('.htop').catch(()=>''));await ad.locator('.adr',{hasText:'an@x.it'}).locator('button',{hasText:'Staff'}).click();await ad.waitForTimeout(800);
await ad.locator('.adr',{hasText:'st@x.it'}).locator('button',{hasText:'Staff'}).click();await ad.waitForTimeout(800);
console.log('ADMIN members:',await sheetTxt(ad));await ad.screenshot({path:'/tmp/club_admin.png'});

await btn(an,'Controlla di nuovo');await an.waitForTimeout(1000);console.log('AN acct:',await sheetTxt(an));
await an.click('#sheet [data-a="cancel"]');
await an.click('[data-a="newm"]');await an.waitForTimeout(300);await an.fill('#inH','Leoni');await an.click('[data-a="begin"]');await an.waitForTimeout(400);
await an.locator('button.ev',{hasText:'Meta'}).first().click();await an.waitForTimeout(2500);

await btn(st,'Controlla di nuovo');await st.waitForTimeout(2000);console.log('ST acct:',await sheetTxt(st));await st.click('#sheet [data-a="cancel"]');
await st.waitForTimeout(500);console.log('ST home:',await homeTxt(st));
console.log('ST delete buttons:',await st.locator('#home .mx').count());
await st.locator('#home .mo',{hasText:'Leoni'}).click();await st.waitForTimeout(500);
console.log('ST body class:',await st.evaluate(()=>document.body.className),'| roTx:',await st.innerText('#roTx'));
await an.locator('button.ev',{hasText:'Trasf.'}).first().click();await an.waitForTimeout(3000);
console.log('ST score after conv:',(await st.innerText('.board, header').catch(()=>'')).slice(0,40).replace(/\n/g,' '));
await st.screenshot({path:'/tmp/club_staff.png'});
// analyst ends match
for(let k=0;k<2;k++){await an.click('#endHalf');await an.waitForTimeout(300);const ok=an.locator('#ov.show #sheet [data-a="ok"]');if(await ok.count())await ok.click();await an.waitForTimeout(500)}
await an.waitForTimeout(2500);{const bk=an.locator('[data-a="chback"]:visible');if(await bk.count())await bk.first().click();await an.waitForTimeout(300)}console.log('AN screen:',await an.evaluate(()=>document.body.className));
await st.click('#homeBtn');await st.waitForTimeout(800);console.log('ST home after end:',await homeTxt(st));
// admin sees it too
await ad.click('#sheet [data-a="cancel"]');await ad.waitForTimeout(1500);console.log('ADMIN home:',await homeTxt(ad));
// staff logout clears club data
await account(st);await btn(st,'Esci');await st.waitForTimeout(1200);console.log('ST home after logout:',await homeTxt(st));
// analyst deletes match
await an.locator('#home .mc',{hasText:'Leoni'}).locator('.mx').click();await an.waitForTimeout(300);await an.click('#sheet [data-a="ok"]');await an.waitForTimeout(2500);
console.log('ADMIN home after delete:',await homeTxt(ad));
// coach asks for a new club
const co=await user('COACH');await login(co,'coach@x.it');await co.waitForTimeout(500);await btn(co,"Il mio club non c'è");await co.fill('#crN','Rho Test');await btn(co,'Invia richiesta');await co.waitForTimeout(1200);
console.log('COACH pending:',await sheetTxt(co));
await ad.waitForTimeout(800);console.log('ADMIN header badge:',(await ad.innerText('.htop')).replace(/\n/g,' '));
await account(ad);await btn(ad,'Gestisci i club');await ad.waitForTimeout(800);console.log('ADMIN clubs:',await sheetTxt(ad));
await ad.locator('[data-mkclub]').click();await ad.waitForTimeout(1500);console.log('ADMIN clubs after:',await sheetTxt(ad));
await btn(co,'Controlla di nuovo');await co.waitForTimeout(1200);console.log('COACH acct:',await sheetTxt(co));
console.log('ERR',errs);await b.close();
