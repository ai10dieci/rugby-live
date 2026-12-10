let ISADMIN=false;
async function fbAuthWatch(){
  const f=await fbInit().catch(()=>null);if(!f)return;
  f.U.onAuthStateChanged(f.auth,async u=>{
    FBUSER=u||null;ISOWNER=false;ISADMIN=false;DBH=null;
    if(u){
      const val=async p=>{try{return (await f.D.get(f.D.ref(f.db,p))).val()}catch(e){return null}};
      ISADMIN=(await val('admins/'+u.uid))===true;
      ISOWNER=ISADMIN||(await val('analysts/'+u.uid))===true;
      if(!ISADMIN&&!ISOWNER&&!(await val('users/'+u.uid))){try{await f.D.set(f.D.ref(f.db,'users/'+u.uid),{email:u.email||'',at:Date.now()})}catch(e){}}
      if(ISOWNER)DBH=makeDBH(f);
    }
    if(scr==='track')render();else renderHome();
  });
}
const NOCFG=`<h2>Accesso analista</h2><p>La diretta non è ancora configurata su questo sito.</p><div class="r"><button data-a="cancel">Chiudi</button></div>`;
function loginSheet(msg,reg){
  if(!window.FB_CONFIG){sheet(NOCFG);return}
  if(FBUSER){
    const role=ISADMIN?'Amministratore: puoi avviare la diretta e gestire gli analisti.':ISOWNER?'Analista abilitato: puoi avviare la diretta dalle impostazioni di una partita.':"Richiesta inviata: l'amministratore deve ancora abilitare questo account. Riapri questa schermata dopo l'approvazione.";
    sheet(`<h2>Account</h2><p>Sei collegato come <b>${esc(FBUSER.email||'')}</b>.</p><p>${role}</p>
    ${ISADMIN?'<div class="r"><button class="pri" data-a="admin">Gestisci analisti</button></div>':''}
    ${!ISOWNER?'<div class="r"><button data-a="recheck">Controlla di nuovo</button></div>':''}
    <div class="r"><button data-a="cancel">Chiudi</button><button class="dan" data-a="logout">Esci</button></div>`);return}
  sheet(`<h2>${reg?'Registrati come analista':'Accesso analista'}</h2><p>${reg?"Crea un account: l'amministratore riceve la richiesta e ti abilita a pubblicare la diretta.":'Serve solo a chi registra la partita, per pubblicare la diretta. Il pubblico non deve accedere.'}</p>
  <label for="lgE">Email</label><input id="lgE" type="email" autocomplete="username" autocapitalize="off" spellcheck="false">
  <label for="lgP">Password${reg?' (almeno 6 caratteri)':''}</label><input id="lgP" type="password" autocomplete="${reg?'new-password':'current-password'}">
  ${msg?`<p class="lgerr">${esc(msg)}</p>`:''}
  <div class="r"><button data-a="cancel">Annulla</button><button class="pri" data-a="${reg?'signup':'login'}">${reg?'Registrati':'Accedi'}</button></div>
  <div class="r">${reg?'<button data-a="alogin">Ho già un account</button>':'<button data-a="aregister">Registrati</button><button data-a="pwreset">Password dimenticata</button>'}</div>`);
}
const authMsg=x=>{const c=x&&x.code||'';return c.includes('email-already')?'Esiste già un account con questa email: usa Accedi.':c.includes('weak-password')?'Password troppo corta: almeno 6 caratteri.':c.includes('invalid-email')?'Email non valida.':c.includes('network')?'Connessione assente, riprova.':c.includes('too-many')?'Troppi tentativi, riprova tra qualche minuto.':'Email o password non corrette.'};
async function doLogin(b,reg){
  const e=$('lgE').value.trim(),pw=$('lgP').value;if(!e||!pw)return;
  b.textContent=reg?'Registrazione…':'Accesso…';b.disabled=true;
  try{const f=await fbInit();await (reg?f.U.createUserWithEmailAndPassword:f.U.signInWithEmailAndPassword)(f.auth,e,pw);closeSheet();toast(reg?"Registrato: attendi l'abilitazione":'Accesso effettuato',false)}
  catch(x){loginSheet(authMsg(x),reg)}
}
async function doReset(){
  const e=$('lgE')&&$('lgE').value.trim();if(!e){loginSheet('Scrivi la tua email, poi premi di nuovo Password dimenticata.');return}
  try{const f=await fbInit();await f.U.sendPasswordResetEmail(f.auth,e);loginSheet('Ti abbiamo inviato una email per scegliere una nuova password.')}catch(x){loginSheet(authMsg(x))}
}
async function recheck(){const f=await fbInit();const u=f.auth.currentUser;if(u){await u.getIdToken(true);const v=(await f.D.get(f.D.ref(f.db,'analysts/'+u.uid)).catch(()=>null));if(v&&v.val()===true){ISOWNER=true;DBH=makeDBH(f)}}loginSheet()}
async function doLogout(){try{const f=await fbInit();await f.U.signOut(f.auth)}catch(e){}closeSheet();toast('Disconnesso',false)}
async function adminSheet(){
  if(!ISADMIN)return loginSheet();
  sheet('<h2>Gestisci analisti</h2><p>Caricamento…</p>');
  const f=await fbInit();let us={},an={};
  try{us=(await f.D.get(f.D.ref(f.db,'users'))).val()||{};an=(await f.D.get(f.D.ref(f.db,'analysts'))).val()||{}}catch(e){sheet('<h2>Gestisci analisti</h2><p class="lgerr">Non riesco a leggere gli utenti.</p><div class="r"><button data-a="cancel">Chiudi</button></div>');return}
  const ids=Object.keys(us).filter(id=>id!==FBUSER.uid).sort((a,b)=>(us[b].at||0)-(us[a].at||0));
  const row=id=>{const ok=an[id]===true;return `<div class="adr"><span><b>${esc(us[id].email||id)}</b><small>${ok?'Analista abilitato':'In attesa di approvazione'}</small></span>${ok?`<button class="dan" data-revoke="${esc(id)}">Revoca</button>`:`<button class="pri" data-approve="${esc(id)}">Approva</button>`}</div>`};
  const wait=ids.filter(id=>an[id]!==true),okl=ids.filter(id=>an[id]===true);
  sheet(`<h2>Gestisci analisti</h2>
  <h3 style="margin-top:0">In attesa</h3>${wait.length?wait.map(row).join(''):'<p>Nessuna richiesta.</p>'}
  <h3>Abilitati</h3>${okl.length?okl.map(row).join(''):'<p>Nessun analista abilitato.</p>'}
  <p>Chi si registra compare qui. Solo gli analisti abilitati possono pubblicare la diretta.</p>
  <div class="r"><button data-a="cancel">Chiudi</button></div>`);
}
async function setAnalyst(id,on){const f=await fbInit();try{await (on?f.D.set(f.D.ref(f.db,'analysts/'+id),true):f.D.remove(f.D.ref(f.db,'analysts/'+id)));toast(on?'Analista abilitato':'Accesso revocato',false)}catch(e){toast('Operazione non riuscita',false)}adminSheet()}
