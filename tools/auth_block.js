let ISADMIN=false,MYCLUB=null,ROLE=null,CLUBNAME='';
const ROLES={staff:'Staff',manager:'Head coach'};const rl=r=>r==='analyst'?'staff':r;
const isWriter=()=>ISADMIN||ROLE==='staff'||ROLE==='manager';
const roItem=it=>!!(it&&it.club)&&!isWriter();
const fval=async p=>{try{return (await FB.D.get(FB.D.ref(FB.db,p))).val()}catch(e){return null}};
const fset=(p,v)=>FB.D.set(FB.D.ref(FB.db,p),v);
const fdel=p=>FB.D.remove(FB.D.ref(FB.db,p));
async function refreshMe(){
  const u=FBUSER;ISADMIN=false;MYCLUB=null;ROLE=null;CLUBNAME='';ISOWNER=false;DBH=null;
  if(u){
    ISADMIN=(await fval('admins/'+u.uid))===true;
    let me=await fval('users/'+u.uid);
    if(!me){me={email:u.email||'',at:Date.now()};try{await fset('users/'+u.uid,me)}catch(e){}}
    MYCLUB=me.club||null;
    if(MYCLUB){const m=await fval('members/'+MYCLUB+'/'+u.uid);ROLE=m&&ROLES[rl(m.role)]?rl(m.role):null;CLUBNAME=(await fval('clubs/'+MYCLUB+'/name'))||''}
    MYREQ=MYCLUB&&!ROLE?await fval('requests/'+MYCLUB+'/'+u.uid):null;MYCREQ=!ISADMIN&&!ROLE?await fval('clubreq/'+u.uid):null;
    ISOWNER=isWriter();if(ISOWNER)DBH=makeDBH(FB);
    setSync();
  }else stopSync();
  watchPending();
  if(scr==='track')render();else if(scr==='home')renderHome();
}
async function fbAuthWatch(){
  const f=await fbInit().catch(()=>null);if(!f){AUTHST='err';gate();return}
  let first=true;
  f.U.onAuthStateChanged(f.auth,async u=>{
    const was=FBUSER;FBUSER=u||null;
    if(!u&&was)dropClubItems();
    await refreshMe();AUTHST='ok';gate();
    if(u&&!first&&!ISADMIN&&!MYCLUB&&!MYCREQ)pickClubSheet();
    first=false;
  });
}
// ---- login gate: without login only the public live link works ----
let AUTHST='wait';
const GATED=()=>!!window.FB_CONFIG&&!SPEC&&!FBUSER;
function gate(){
  const g=$('gate');if(!g)return;const on=GATED();g.hidden=!on;document.body.classList.toggle('gated',on);
  if(!on){const f=g.querySelector('.gfm');f.innerHTML='';f.hidden=true;return}
  if(scr!=='home'){try{goHome()}catch(e){}}
  closeSheet();
  const t=g.querySelector('.gtx');t.hidden=AUTHST==='ok';t.textContent=AUTHST==='err'?'Connessione non riuscita. Controlla la rete e ricarica la pagina.':'Caricamento…';
  if(AUTHST==='ok'&&!g.querySelector('.gfm').innerHTML)loginSheet();
}
// ---- sync of club matches ----
const SYNC={subs:{},last:{},t:null,ready:{},cw:null,names:{}};
const ser=it=>JSON.stringify({id:it.id,at:it.at,st:it.st,end:it.end||null,live:it.live||null,d:it.d});
const synced=c=>!!c&&c in SYNC.subs;
const pending=it=>!!it.club&&SYNC.last[it.id]!==ser(it);
// admin: every club (follows the club list); members: their own club
function setSync(){
  if(ISADMIN){
    if(!SYNC.cw)SYNC.cw=FB.D.onValue(FB.D.ref(FB.db,'clubs'),sn=>{const v=sn.val()||{};SYNC.names={};for(const [k,c] of Object.entries(v))SYNC.names[k]=c&&c.name||k;syncClubs(Object.keys(v));if(scr==='home')renderHome()},()=>{});
  }else{
    if(SYNC.cw){try{SYNC.cw()}catch(e){}SYNC.cw=null}
    SYNC.names=MYCLUB?{[MYCLUB]:CLUBNAME}:{};
    syncClubs(MYCLUB&&ROLE?[MYCLUB]:[]);
  }
}
function syncClubs(ids){
  for(const c of Object.keys(SYNC.subs))if(!ids.includes(c)){try{SYNC.subs[c]()}catch(e){}delete SYNC.subs[c];delete SYNC.ready[c]}
  for(const c of ids)if(!SYNC.subs[c]){SYNC.ready[c]=false;SYNC.subs[c]=FB.D.onValue(FB.D.ref(FB.db,'matches/'+c),sn=>mergeRemote(c,sn.val()||{}),()=>{})}
}
function stopSync(){
  if(SYNC.cw){try{SYNC.cw()}catch(e){}SYNC.cw=null}
  for(const f of Object.values(SYNC.subs)){try{f()}catch(e){}}
  SYNC.subs={};SYNC.ready={};SYNC.last={};SYNC.names={};
}
function mergeRemote(cid,obj){
  if(SPEC||!DB||!synced(cid))return;let ch=false;
  for(const [id,v] of Object.entries(obj)){
    if(!v||typeof v.s!=='string'||SYNC.last[id]===v.s)continue;
    let r;try{r=JSON.parse(v.s)}catch(e){continue}
    if(!r||!r.d||!Array.isArray(r.d.ev))continue;
    const loc=DB.items.find(i=>i.id===id);
    if(loc&&SYNC.last[id]!==undefined&&ser(loc)!==SYNC.last[id])continue;
    if(loc&&SYNC.last[id]===undefined&&(loc.u||0)>(v.upd||0)){SYNC.last[id]=v.s;continue}
    norm(r.d);const it={id:r.id,at:r.at,st:r.st,d:r.d,club:cid,u:v.upd||0};if(r.end)it.end=r.end;if(r.live)it.live=r.live;
    SYNC.last[id]=v.s;
    if(loc){Object.keys(loc).forEach(k=>delete loc[k]);Object.assign(loc,it);if(CUR===loc){S=loc.d;applyColors()}}else DB.items.push(it);
    ch=true;
  }
  if(SYNC.ready[cid]){for(const it of [...DB.items])if(it.club===cid&&!(it.id in obj)&&SYNC.last[it.id]!==undefined&&!pending(it)&&CUR!==it){DB.items=DB.items.filter(x=>x!==it);delete SYNC.last[it.id];ch=true}}
  SYNC.ready[cid]=true;
  if(ch){try{localStorage.setItem(KEY,JSON.stringify({v:2,noDemo:!!DB.noDemo,defMods:DB.defMods,items:DB.items.filter(i=>!i.draft)}))}catch(e){}
    if(scr==='home')renderHome();else if(scr==='track'&&CUR&&roItem(CUR))render()}
  scheduleSync();
}
function scheduleSync(){if(!Object.keys(SYNC.subs).length||!isWriter())return;clearTimeout(SYNC.t);SYNC.t=setTimeout(pushSync,1200)}
async function pushSync(){
  if(!Object.keys(SYNC.subs).length||!isWriter()||!DB)return;let fail=false;
  for(const it of DB.items){
    if(!synced(it.club)||it.draft||it.demo)continue;
    const s=ser(it);if(SYNC.last[it.id]===s)continue;
    const upd=Date.now();
    try{await fset('matches/'+it.club+'/'+it.id,{owner:it.owner||FBUSER.uid,upd,s});SYNC.last[it.id]=s;it.u=upd}catch(e){fail=true}
  }
  if(fail){clearTimeout(SYNC.t);SYNC.t=setTimeout(pushSync,8000)}
}
// ---- home: club name on cards and club filter (when matches come from more than one club) ----
let HCL=(()=>{try{return localStorage.getItem('rugbyStats.hcl')||''}catch(e){return ''}})();
const clubName=c=>c?(SYNC.names[c]||(c===MYCLUB&&CLUBNAME)||'Club'):'Questo dispositivo';
const homeGroups=()=>{const g=[];for(const i of DB.items)if(!i.draft&&!i.demo){const k=i.club||'';if(!g.includes(k))g.push(k)}return g.sort((a,b)=>a===''?1:b===''?-1:clubName(a).localeCompare(clubName(b)))};
const multiClub=()=>homeGroups().length>1;
const homeOk=it=>{if(!multiClub()||!HCL)return true;const g=homeGroups();if(HCL!=='-'&&!g.includes(HCL))return true;return HCL==='-'?!it.club:it.club===HCL};
const clubTag=it=>multiClub()&&!it.demo?`<b>${esc(clubName(it.club))}</b> · `:'';
function clubFilter(){
  if(!multiClub())return '';const g=homeGroups();const cur=HCL&&(HCL==='-'?g.includes(''):g.includes(HCL))?HCL:'';
  const b=(k,l)=>`<button data-hcl="${esc(k)}" aria-pressed="${cur===k}">${esc(l)}</button>`;
  return `<div class="seg hcl">${b('','Tutti i club')}${g.map(k=>b(k||'-',clubName(k))).join('')}</div>`;
}
function cloudDel(it){if(it&&it.club&&isWriter()&&FB){fdel('matches/'+it.club+'/'+it.id).catch(()=>{});delete SYNC.last[it.id]}}
function dropClubItems(){if(!DB)return;DB.items=DB.items.filter(i=>!i.club||pending(i));if(CUR&&CUR.club&&!DB.items.includes(CUR)){CUR=null;S=null;scr='home'}save()}
const localOnly=()=>DB?DB.items.filter(i=>!i.club&&!i.demo&&!i.draft):[];
function uploadLocal(){if(!MYCLUB||!isWriter())return;const l=localOnly();l.forEach(i=>i.club=MYCLUB);save();scheduleSync();toast(`${l.length} ${l.length===1?'partita caricata':'partite caricate'} nel club`,false);loginSheet()}
// ---- pending requests counter ----
let PEND=0,MYREQ=null,MYCREQ=null;const PW={offs:[],a:0,b:0};
function watchPending(){
  PW.offs.forEach(f=>{try{f()}catch(e){}});PW.offs=[];PW.a=PW.b=0;PEND=0;
  if(!FBUSER||!FB)return;
  const upd=()=>{const n=PW.a+PW.b;if(n!==PEND){PEND=n;if(scr==='home')renderHome()}};
  const cnt=(v,mgrView)=>{let n=0;for(const c of Object.values(v||{}))for(const r of Object.values(c||{}))if(!mgrView||r.role!=='manager')n++;return n};
  if(ISADMIN){
    PW.offs.push(FB.D.onValue(FB.D.ref(FB.db,'requests'),sn=>{PW.a=cnt(sn.val(),false);upd()},()=>{}));
    PW.offs.push(FB.D.onValue(FB.D.ref(FB.db,'clubreq'),sn=>{PW.b=Object.keys(sn.val()||{}).length;upd()},()=>{}));
  }else if(ROLE==='manager'&&MYCLUB){
    PW.offs.push(FB.D.onValue(FB.D.ref(FB.db,'requests/'+MYCLUB),sn=>{PW.a=cnt({x:sn.val()},true);upd()},()=>{}));
  }
}
const badge=()=>PEND?` <span class="bdg">${PEND}</span>`:'';
// ---- sheets ----
const NOCFG=`<h2>Accesso</h2><p>La diretta non è ancora configurata su questo sito.</p><div class="r"><button data-a="cancel">Chiudi</button></div>`;
function loginSheet(msg,reg){
  if(!window.FB_CONFIG){sheet(NOCFG);return}
  if(FBUSER){
    let role;
    if(ROLE)role=`<b>${ROLES[ROLE]}</b> del club <b>${esc(CLUBNAME)}</b>. ${ROLE==='manager'?'Registri le partite, avvii la diretta e approvi lo staff del club.':'Registri le partite del club e avvii la diretta.'}`;
    else if(MYCREQ)role=`Hai chiesto di creare il club <b>${esc(MYCREQ.name||'')}</b>: l'amministratore deve approvarlo. Poi premi Controlla di nuovo.`;
    else if(MYCLUB)role=`Hai chiesto di entrare nel club <b>${esc(CLUBNAME)}</b>${MYREQ&&ROLES[rl(MYREQ.role)]?` come <b>${ROLES[rl(MYREQ.role)]}</b>`:''}: aspetta l'approvazione, poi premi Controlla di nuovo.`;
    else role=ISADMIN?'':'Scegli il tuo club per inviare la richiesta di accesso.';
    const n=isWriter()&&MYCLUB?localOnly().length:0;
    sheet(`<h2>Account</h2><p>Sei collegato come <b>${esc(FBUSER.email||'')}</b>.</p>
    ${ISADMIN?'<p><b>Amministratore</b>: gestisci tutti i club e le persone.</p>':''}${role?`<p>${role}</p>`:''}
    ${ISADMIN?`<div class="r"><button class="pri" data-a="clubs">Gestisci i club${badge()}</button></div>`:''}
    ${ROLE==='manager'?`<div class="r"><button class="${ISADMIN?'':'pri'}" data-club="${esc(MYCLUB)}">Gestisci ${esc(CLUBNAME)}${ISADMIN?'':badge()}</button></div>`:''}
    ${n?`<div class="r"><button data-a="upload">Carica nel club ${n} ${n===1?'partita':'partite'} di questo dispositivo</button></div>`:''}
    ${!ISADMIN&&!ROLE?`<div class="r">${MYCLUB||MYCREQ?'<button data-a="recheck">Controlla di nuovo</button>':''}<button data-a="pickclub">${MYCLUB||MYCREQ?'Cambia richiesta':'Scegli il club'}</button></div>`:''}
    <div class="r"><button data-a="cancel">Chiudi</button><button class="dan" data-a="logout">Esci</button></div>`);return}
  const G=GATED()&&$('gate');
  (G?h=>{const f=G.querySelector('.gfm');f.innerHTML=h;f.hidden=false;const i=f.querySelector(msg?'#lgP':'#lgE');if(i&&matchMedia('(pointer:fine)').matches)i.focus()}:sheet)(`<h2>${reg?'Registrati':'Accedi'}</h2><p>${reg?"Crea il tuo account, poi scegli il tuo club e il ruolo che chiedi.":'Per head coach e staff dei club.'}</p>
  <label for="lgE">Email</label><input id="lgE" type="email" autocomplete="username" autocapitalize="off" spellcheck="false">
  <label for="lgP">Password${reg?' (almeno 6 caratteri)':''}</label><input id="lgP" type="password" autocomplete="${reg?'new-password':'current-password'}">
  ${msg?`<p class="lgerr">${esc(msg)}</p>`:''}
  <div class="r">${G?'':'<button data-a="cancel">Annulla</button>'}<button class="pri" data-a="${reg?'signup':'login'}">${reg?'Registrati':'Accedi'}</button></div>
  <div class="r">${reg?'<button data-a="alogin">Ho già un account</button>':'<button data-a="aregister">Registrati</button><button data-a="pwreset">Password dimenticata</button>'}</div>`);
}
async function pickClubSheet(){
  sheet('<h2>Scegli il tuo club</h2><p>Caricamento…</p>');
  const cl=(await fval('clubs'))||{};const ids=Object.keys(cl).sort((a,b)=>String(cl[a].name).localeCompare(String(cl[b].name)));
  sheet(`<h2>Scegli il tuo club</h2>
  ${ids.length?ids.map(id=>`<div class="r"><button data-pick="${esc(id)}">${esc(cl[id].name||id)}</button></div>`).join(''):'<p>Non ci sono ancora club.</p>'}
  <div class="r"><button data-a="newclubreq">Il mio club non c'è</button></div>
  <div class="r"><button data-a="cancel">Più tardi</button></div>`);
}
async function pickRoleSheet(cid){
  const name=(await fval('clubs/'+cid+'/name'))||'';
  sheet(`<h2>${esc(name)}</h2><p>Che ruolo chiedi nel club?</p>
  <div class="r"><button data-req="${esc(cid+'|staff')}">Staff</button></div><p>Registri le partite e avvii la diretta. Ti approva l'head coach del club.</p>
  <div class="r"><button data-req="${esc(cid+'|manager')}">Head coach</button></div><p>Come lo staff, in più approvi le persone del club. Lo decide l'amministratore.</p>
  <div class="r"><button data-a="pickclub">Indietro</button></div>`);
}
async function clearMyRequests(){
  const u=FBUSER;if(MYCLUB&&!ROLE)await fdel('requests/'+MYCLUB+'/'+u.uid).catch(()=>{});
  if(MYCREQ)await fdel('clubreq/'+u.uid).catch(()=>{});
}
async function pickClub(arg){
  const [cid,role]=arg.split('|');const u=FBUSER;if(!u)return;
  try{
    await clearMyRequests();
    await fset('users/'+u.uid,{email:u.email||'',at:Date.now(),club:cid});
    await fset('requests/'+cid+'/'+u.uid,{email:u.email||'',at:Date.now(),role:ROLES[role]?role:'staff'});
    toast('Richiesta inviata',false);
  }catch(e){toast('Richiesta non riuscita, riprova',false)}
  await refreshMe();loginSheet();
}
function newClubReqSheet(msg){
  sheet(`<h2>Nuovo club</h2><p>Scrivi il nome del tuo club. L'amministratore lo crea e ti nomina head coach: poi potrai approvare il tuo staff.</p>
  <label for="crN">Nome del club</label><input id="crN" maxlength="50" autocomplete="off">
  ${msg?`<p class="lgerr">${esc(msg)}</p>`:''}
  <div class="r"><button data-a="pickclub">Indietro</button><button class="pri" data-a="sendclubreq">Invia richiesta</button></div>`);
}
async function sendClubReq(){
  const n=$('crN').value.trim();if(!n)return newClubReqSheet('Scrivi il nome del club.');
  const u=FBUSER;
  try{await clearMyRequests();await fset('users/'+u.uid,{email:u.email||'',at:Date.now()});await fset('clubreq/'+u.uid,{name:n.slice(0,50),email:u.email||'',at:Date.now()});toast('Richiesta inviata',false)}
  catch(e){toast('Richiesta non riuscita, riprova',false)}
  await refreshMe();loginSheet();
}
const authMsg=x=>{const c=x&&x.code||'';return c.includes('email-already')?'Esiste già un account con questa email: usa Accedi.':c.includes('weak-password')?'Password troppo corta: almeno 6 caratteri.':c.includes('invalid-email')?'Email non valida.':c.includes('network')?'Connessione assente, riprova.':c.includes('too-many')?'Troppi tentativi, riprova tra qualche minuto.':'Email o password non corrette.'};
async function doLogin(b,reg){
  const e=$('lgE').value.trim(),pw=$('lgP').value;if(!e||!pw)return;
  b.textContent=reg?'Registrazione…':'Accesso…';b.disabled=true;
  try{const f=await fbInit();await (reg?f.U.createUserWithEmailAndPassword:f.U.signInWithEmailAndPassword)(f.auth,e,pw);closeSheet();toast(reg?'Account creato':'Accesso effettuato',false)}
  catch(x){loginSheet(authMsg(x),reg)}
}
async function doReset(){
  const e=$('lgE')&&$('lgE').value.trim();if(!e){loginSheet('Scrivi la tua email, poi premi di nuovo Password dimenticata.');return}
  try{const f=await fbInit();await f.U.sendPasswordResetEmail(f.auth,e);loginSheet('Ti abbiamo inviato una email per scegliere una nuova password.')}catch(x){loginSheet(authMsg(x))}
}
async function recheck(){await refreshMe();loginSheet()}
async function doLogout(){clearTimeout(SYNC.t);await pushSync().catch(()=>{});try{const f=await fbInit();await f.U.signOut(f.auth)}catch(e){}closeSheet();toast('Disconnesso',false)}
async function clubsSheet(){
  if(!ISADMIN)return loginSheet();
  sheet('<h2>Club</h2><p>Caricamento…</p>');
  const cl=(await fval('clubs'))||{},rq=(await fval('requests'))||{},cr=(await fval('clubreq'))||{};
  const ids=Object.keys(cl).sort((a,b)=>String(cl[a].name).localeCompare(String(cl[b].name)));
  const crs=Object.keys(cr).sort((a,b)=>(cr[a].at||0)-(cr[b].at||0));
  const nr=id=>Object.keys(rq[id]||{}).length;
  sheet(`<h2>Club</h2>
  ${crs.length?`<h3 style="margin-top:0">Richieste di nuovi club</h3>${crs.map(u=>`<div class="adr"><span><b>${esc(cr[u].name||'')}</b><small>${esc(cr[u].email||'')} · diventerà head coach</small></span><span class="r adb"><button class="pri" data-mkclub="${esc(u)}">Crea</button><button class="dan" data-rejclub="${esc(u)}">No</button></span></div>`).join('')}<h3>Club</h3>`:''}
  ${ids.length?ids.map(id=>`<div class="r"><button data-club="${esc(id)}">${esc(cl[id].name||id)}${id===MYCLUB?' · il tuo club':''}${nr(id)?` <span class="bdg">${nr(id)}</span>`:''}</button></div>`).join(''):'<p>Nessun club. Creane uno qui sotto.</p>'}
  <h3>Nuovo club</h3><label for="clN">Nome del club</label><input id="clN" maxlength="50" autocomplete="off">
  <div class="r"><button data-a="cancel">Chiudi</button><button class="pri" data-a="newclub">Crea club</button></div>`);
}
const newCid=()=>'c'+Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');
async function newClub(){
  const n=$('clN').value.trim();if(!n)return;const id=newCid();
  try{await fset('clubs/'+id,{name:n.slice(0,50),at:Date.now()});toast('Club creato',false)}catch(e){toast('Creazione non riuscita',false)}
  clubSheet(id);
}
async function clubReqAct(kind,uid){
  try{
    if(kind==='mk'){
      const r=await fval('clubreq/'+uid);if(!r)return clubsSheet();const id=newCid();
      await fset('clubs/'+id,{name:String(r.name||'Club').slice(0,50),at:Date.now()});
      await fset('members/'+id+'/'+uid,{role:'manager',email:r.email||''});
      await fset('users/'+uid,{email:r.email||'',at:Date.now(),club:id});
      await fdel('clubreq/'+uid);toast('Club creato, head coach nominato',false);
    }else{await fdel('clubreq/'+uid);toast('Richiesta rifiutata',false)}
  }catch(e){toast('Operazione non riuscita',false)}
  clubsSheet();
}
async function clubSheet(cid){
  if(!(ISADMIN||(ROLE==='manager'&&cid===MYCLUB)))return loginSheet();
  sheet('<h2>Club</h2><p>Caricamento…</p>');
  const name=(await fval('clubs/'+cid+'/name'))||'Club',rq=(await fval('requests/'+cid))||{},mb=(await fval('members/'+cid))||{};
  const rqs=Object.keys(rq).filter(id=>ISADMIN||rq[id].role!=='manager').sort((a,b)=>(rq[b].at||0)-(rq[a].at||0)),mbs=Object.keys(mb).sort((a,b)=>String(mb[a].email).localeCompare(String(mb[b].email)));
  const hidden=Object.keys(rq).length-rqs.length;
  const rrow=id=>{const want=ROLES[rl(rq[id].role)]?rl(rq[id].role):'staff';
    const bt=r=>`<button class="${r===want?'pri':''}" data-appr="${esc(cid+'|'+id+'|'+r)}">${ROLES[r]}</button>`;
    return `<div class="adr"><span><b>${esc(rq[id].email||id)}</b><small>Chiede: ${ROLES[want]}</small></span><span class="r adb">${bt('staff')}${ISADMIN?bt('manager'):''}<button class="dan" data-rej="${esc(cid+'|'+id)}">No</button></span></div>`};
  const canMng=id=>ISADMIN||(mb[id].role!=='manager'&&id!==FBUSER.uid);
  const opts=id=>Object.keys(ROLES).filter(r=>ISADMIN||r!=='manager').filter(r=>r!==rl(mb[id].role)).map(r=>`<button data-role="${esc(cid+'|'+id+'|'+r)}">Rendi ${r==='manager'?'head coach':'staff'}</button>`).join('');
  const mrow=id=>`<div class="adr"><span><b>${esc(mb[id].email||id)}</b><small>${ROLES[rl(mb[id].role)]||'?'}${id===FBUSER.uid?' · tu':''}</small></span>${canMng(id)?`<span class="r adb">${opts(id)}<button class="dan" data-rmm="${esc(cid+'|'+id)}">Rimuovi</button></span>`:''}</div>`;
  sheet(`<h2>${esc(name)}</h2>
  <h3 style="margin-top:0">Richieste</h3>${rqs.length?rqs.map(rrow).join(''):'<p>Nessuna richiesta.</p>'}${hidden?`<p>${hidden===1?'Una persona chiede':hidden+' persone chiedono'} di diventare head coach: lo decide l'amministratore.</p>`:''}
  <h3>Membri</h3>${mbs.length?mbs.map(mrow).join(''):'<p>Nessun membro.</p>'}
  <p>Il pulsante evidenziato è il ruolo chiesto. <b>Staff</b> registra le partite del club e avvia la diretta. <b>Head coach</b> in più approva lo staff del club.</p>
  ${ISADMIN&&MYCLUB!==cid?`<div class="r"><button data-join="${esc(cid)}">Entra in questo club come head coach</button></div>`:''}
  <div class="r">${ISADMIN?'<button data-a="clubs">Tutti i club</button>':''}<button data-a="cancel">Chiudi</button></div>`);
}
async function clubAct(kind,arg){
  const [cid,uid,role]=arg.split('|');
  try{
    if(kind==='appr'){const r=(await fval('requests/'+cid+'/'+uid))||{};await fset('members/'+cid+'/'+uid,{role,email:r.email||''});await fdel('requests/'+cid+'/'+uid);toast('Approvato',false)}
    else if(kind==='rej'){await fdel('requests/'+cid+'/'+uid);toast('Richiesta rifiutata',false)}
    else if(kind==='role'){const m=(await fval('members/'+cid+'/'+uid))||{};await fset('members/'+cid+'/'+uid,{role,email:m.email||''});toast('Ruolo aggiornato',false)}
    else if(kind==='rmm'){await fdel('members/'+cid+'/'+uid);toast('Rimosso dal club',false)}
    else if(kind==='join'){await fset('members/'+cid+'/'+FBUSER.uid,{role:'manager',email:FBUSER.email||''});await fset('users/'+FBUSER.uid,{email:FBUSER.email||'',at:Date.now(),club:cid});toast('Ora fai parte del club',false)}
  }catch(e){toast('Operazione non riuscita',false)}
  if(uid===FBUSER.uid||kind==='join')await refreshMe();
  clubSheet(cid);
}
