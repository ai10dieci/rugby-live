let ISADMIN=false,MYCLUB=null,ROLE=null,CLUBNAME='';
const ROLES={staff:'Staff',analyst:'Analista',manager:'Responsabile'};
const isWriter=()=>ISADMIN||ROLE==='analyst'||ROLE==='manager';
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
    if(MYCLUB){const m=await fval('members/'+MYCLUB+'/'+u.uid);ROLE=m&&ROLES[m.role]?m.role:null;CLUBNAME=(await fval('clubs/'+MYCLUB+'/name'))||''}
    ISOWNER=isWriter();if(ISOWNER)DBH=makeDBH(FB);
    if(MYCLUB&&ROLE)startSync();else stopSync();
  }else stopSync();
  if(scr==='track')render();else if(scr==='home')renderHome();
}
async function fbAuthWatch(){
  const f=await fbInit().catch(()=>null);if(!f)return;
  let first=true;
  f.U.onAuthStateChanged(f.auth,async u=>{
    const was=FBUSER;FBUSER=u||null;
    if(!u&&was)dropClubItems();
    await refreshMe();
    if(u&&!first&&!ISADMIN&&!MYCLUB)pickClubSheet();
    first=false;
  });
}
// ---- sync of club matches ----
const SYNC={off:null,last:{},t:null,club:null,ready:false};
const ser=it=>JSON.stringify({id:it.id,at:it.at,st:it.st,end:it.end||null,live:it.live||null,d:it.d});
const pending=it=>!!it.club&&SYNC.last[it.id]!==ser(it);
function startSync(){
  if(SYNC.club===MYCLUB&&SYNC.off)return;stopSync();SYNC.club=MYCLUB;SYNC.ready=false;
  SYNC.off=FB.D.onValue(FB.D.ref(FB.db,'matches/'+MYCLUB),sn=>mergeRemote(sn.val()||{}),()=>{});
}
function stopSync(){if(SYNC.off){try{SYNC.off()}catch(e){}}SYNC.off=null;SYNC.club=null;SYNC.last={};SYNC.ready=false}
function mergeRemote(obj){
  if(SPEC||!DB)return;let ch=false;
  for(const [id,v] of Object.entries(obj)){
    if(!v||typeof v.s!=='string'||SYNC.last[id]===v.s)continue;
    let r;try{r=JSON.parse(v.s)}catch(e){continue}
    if(!r||!r.d||!Array.isArray(r.d.ev))continue;
    const loc=DB.items.find(i=>i.id===id);
    if(loc&&SYNC.last[id]!==undefined&&ser(loc)!==SYNC.last[id])continue;
    if(loc&&SYNC.last[id]===undefined&&(loc.u||0)>(v.upd||0)){SYNC.last[id]=v.s;continue}
    norm(r.d);const it={id:r.id,at:r.at,st:r.st,d:r.d,club:SYNC.club,u:v.upd||0};if(r.end)it.end=r.end;if(r.live)it.live=r.live;
    SYNC.last[id]=v.s;
    if(loc){Object.keys(loc).forEach(k=>delete loc[k]);Object.assign(loc,it);if(CUR===loc){S=loc.d;applyColors()}}else DB.items.push(it);
    ch=true;
  }
  if(SYNC.ready){for(const it of [...DB.items])if(it.club===SYNC.club&&!(it.id in obj)&&SYNC.last[it.id]!==undefined&&!pending(it)&&CUR!==it){DB.items=DB.items.filter(x=>x!==it);delete SYNC.last[it.id];ch=true}}
  SYNC.ready=true;
  if(ch){try{localStorage.setItem(KEY,JSON.stringify({v:2,noDemo:!!DB.noDemo,defMods:DB.defMods,items:DB.items.filter(i=>!i.draft)}))}catch(e){}
    if(scr==='home')renderHome();else if(scr==='track'&&CUR&&roItem(CUR))render()}
  scheduleSync();
}
function scheduleSync(){if(!SYNC.club||!isWriter())return;clearTimeout(SYNC.t);SYNC.t=setTimeout(pushSync,1200)}
async function pushSync(){
  if(!SYNC.club||!isWriter()||!DB)return;let fail=false;
  for(const it of DB.items){
    if(it.club!==SYNC.club||it.draft||it.demo)continue;
    const s=ser(it);if(SYNC.last[it.id]===s)continue;
    const upd=Date.now();
    try{await fset('matches/'+SYNC.club+'/'+it.id,{owner:it.owner||FBUSER.uid,upd,s});SYNC.last[it.id]=s;it.u=upd}catch(e){fail=true}
  }
  if(fail){clearTimeout(SYNC.t);SYNC.t=setTimeout(pushSync,8000)}
}
function cloudDel(it){if(it&&it.club&&isWriter()&&FB){fdel('matches/'+it.club+'/'+it.id).catch(()=>{});delete SYNC.last[it.id]}}
function dropClubItems(){if(!DB)return;DB.items=DB.items.filter(i=>!i.club||pending(i));if(CUR&&CUR.club&&!DB.items.includes(CUR)){CUR=null;S=null;scr='home'}save()}
const localOnly=()=>DB?DB.items.filter(i=>!i.club&&!i.demo&&!i.draft):[];
function uploadLocal(){if(!MYCLUB||!isWriter())return;const l=localOnly();l.forEach(i=>i.club=MYCLUB);save();scheduleSync();toast(`${l.length} ${l.length===1?'partita caricata':'partite caricate'} nel club`,false);loginSheet()}
// ---- sheets ----
const NOCFG=`<h2>Accesso</h2><p>La diretta non è ancora configurata su questo sito.</p><div class="r"><button data-a="cancel">Chiudi</button></div>`;
function loginSheet(msg,reg){
  if(!window.FB_CONFIG){sheet(NOCFG);return}
  if(FBUSER){
    let role;
    if(ROLE)role=`<b>${ROLES[ROLE]}</b> del club <b>${esc(CLUBNAME)}</b>. ${ROLE==='staff'?'Vedi tutte le partite del club, senza modificarle.':'Registri le partite del club e avvii la diretta.'}`;
    else if(MYCLUB)role=`Richiesta inviata al club <b>${esc(CLUBNAME)}</b>: aspetta che venga approvata, poi premi Controlla di nuovo.`;
    else role=ISADMIN?'':'Scegli il tuo club per inviare la richiesta di accesso.';
    const n=isWriter()&&MYCLUB?localOnly().length:0;
    sheet(`<h2>Account</h2><p>Sei collegato come <b>${esc(FBUSER.email||'')}</b>.</p>
    ${ISADMIN?'<p><b>Amministratore</b>: gestisci tutti i club e le persone.</p>':''}${role?`<p>${role}</p>`:''}
    ${ISADMIN?'<div class="r"><button class="pri" data-a="clubs">Gestisci i club</button></div>':ROLE==='manager'?`<div class="r"><button class="pri" data-club="${esc(MYCLUB)}">Gestisci ${esc(CLUBNAME)}</button></div>`:''}
    ${n?`<div class="r"><button data-a="upload">Carica nel club ${n} ${n===1?'partita':'partite'} di questo dispositivo</button></div>`:''}
    ${!ISADMIN&&!ROLE?`<div class="r">${MYCLUB?'<button data-a="recheck">Controlla di nuovo</button>':''}<button data-a="pickclub">${MYCLUB?'Cambia club':'Scegli il club'}</button></div>`:''}
    <div class="r"><button data-a="cancel">Chiudi</button><button class="dan" data-a="logout">Esci</button></div>`);return}
  sheet(`<h2>${reg?'Registrati':'Accedi'}</h2><p>${reg?"Crea il tuo account, poi scegli il tuo club: il responsabile ti abilita come analista o staff.":'Per analisti e staff dei club. Il pubblico della diretta non deve accedere.'}</p>
  <label for="lgE">Email</label><input id="lgE" type="email" autocomplete="username" autocapitalize="off" spellcheck="false">
  <label for="lgP">Password${reg?' (almeno 6 caratteri)':''}</label><input id="lgP" type="password" autocomplete="${reg?'new-password':'current-password'}">
  ${msg?`<p class="lgerr">${esc(msg)}</p>`:''}
  <div class="r"><button data-a="cancel">Annulla</button><button class="pri" data-a="${reg?'signup':'login'}">${reg?'Registrati':'Accedi'}</button></div>
  <div class="r">${reg?'<button data-a="alogin">Ho già un account</button>':'<button data-a="aregister">Registrati</button><button data-a="pwreset">Password dimenticata</button>'}</div>`);
}
async function pickClubSheet(){
  sheet('<h2>Scegli il tuo club</h2><p>Caricamento…</p>');
  const cl=(await fval('clubs'))||{};const ids=Object.keys(cl).sort((a,b)=>String(cl[a].name).localeCompare(String(cl[b].name)));
  sheet(`<h2>Scegli il tuo club</h2><p>Il responsabile del club riceve la richiesta e ti abilita.</p>
  ${ids.length?ids.map(id=>`<div class="r"><button data-pick="${esc(id)}">${esc(cl[id].name||id)}</button></div>`).join(''):"<p>Non ci sono ancora club. Chiedi all'amministratore di crearne uno.</p>"}
  <div class="r"><button data-a="cancel">Più tardi</button></div>`);
}
async function pickClub(cid){
  const u=FBUSER;if(!u)return;
  try{
    if(MYCLUB&&MYCLUB!==cid&&!ROLE)await fdel('requests/'+MYCLUB+'/'+u.uid).catch(()=>{});
    await fset('users/'+u.uid,{email:u.email||'',at:Date.now(),club:cid});
    await fset('requests/'+cid+'/'+u.uid,{email:u.email||'',at:Date.now()});
    toast('Richiesta inviata',false);
  }catch(e){toast('Richiesta non riuscita, riprova',false)}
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
  const cl=(await fval('clubs'))||{};const ids=Object.keys(cl).sort((a,b)=>String(cl[a].name).localeCompare(String(cl[b].name)));
  sheet(`<h2>Club</h2>${ids.length?ids.map(id=>`<div class="r"><button data-club="${esc(id)}">${esc(cl[id].name||id)}${id===MYCLUB?' · il tuo club':''}</button></div>`).join(''):'<p>Nessun club. Creane uno qui sotto.</p>'}
  <h3>Nuovo club</h3><label for="clN">Nome del club</label><input id="clN" maxlength="50" autocomplete="off">
  <div class="r"><button data-a="cancel">Chiudi</button><button class="pri" data-a="newclub">Crea club</button></div>`);
}
async function newClub(){
  const n=$('clN').value.trim();if(!n)return;
  const id='c'+Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');
  try{await fset('clubs/'+id,{name:n.slice(0,50),at:Date.now()});toast('Club creato',false)}catch(e){toast('Creazione non riuscita',false)}
  clubSheet(id);
}
async function clubSheet(cid){
  if(!(ISADMIN||(ROLE==='manager'&&cid===MYCLUB)))return loginSheet();
  sheet('<h2>Club</h2><p>Caricamento…</p>');
  const name=(await fval('clubs/'+cid+'/name'))||'Club',rq=(await fval('requests/'+cid))||{},mb=(await fval('members/'+cid))||{};
  const rqs=Object.keys(rq).sort((a,b)=>(rq[b].at||0)-(rq[a].at||0)),mbs=Object.keys(mb).sort((a,b)=>String(mb[a].email).localeCompare(String(mb[b].email)));
  const rrow=id=>`<div class="adr"><span><b>${esc(rq[id].email||id)}</b><small>Chiede di entrare: scegli il ruolo</small></span><span class="r adb"><button class="pri" data-appr="${esc(cid+'|'+id+'|staff')}">Staff</button><button class="pri" data-appr="${esc(cid+'|'+id+'|analyst')}">Analista</button><button class="dan" data-rej="${esc(cid+'|'+id)}">No</button></span></div>`;
  const canMng=id=>ISADMIN||(mb[id].role!=='manager'&&id!==FBUSER.uid);
  const opts=id=>Object.keys(ROLES).filter(r=>ISADMIN||r!=='manager').filter(r=>r!==mb[id].role).map(r=>`<button data-role="${esc(cid+'|'+id+'|'+r)}">Rendi ${ROLES[r].toLowerCase()}</button>`).join('');
  const mrow=id=>`<div class="adr"><span><b>${esc(mb[id].email||id)}</b><small>${ROLES[mb[id].role]||'?'}${id===FBUSER.uid?' · tu':''}</small></span>${canMng(id)?`<span class="r adb">${opts(id)}<button class="dan" data-rmm="${esc(cid+'|'+id)}">Rimuovi</button></span>`:''}</div>`;
  sheet(`<h2>${esc(name)}</h2>
  <h3 style="margin-top:0">Richieste</h3>${rqs.length?rqs.map(rrow).join(''):'<p>Nessuna richiesta.</p>'}
  <h3>Membri</h3>${mbs.length?mbs.map(mrow).join(''):'<p>Nessun membro.</p>'}
  <p><b>Staff</b> vede le partite del club. <b>Analista</b> le registra e avvia la diretta. <b>Responsabile</b> in più approva le persone del club.</p>
  ${ISADMIN&&MYCLUB!==cid?`<div class="r"><button data-join="${esc(cid)}">Entra in questo club come responsabile</button></div>`:''}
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
