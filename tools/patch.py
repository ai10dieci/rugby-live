import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def rep(a,b,cnt=1):
    global s
    n=s.count(a)
    assert n==cnt,(n,a[:80])
    s=s.replace(a,b)
# head: manifest, config
rep('<link rel="preconnect" href="https://fonts.googleapis.com">',
 '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon.svg" type="image/svg+xml">\n<meta name="theme-color" content="#1d2024">\n<script src="config.js"></script>\n<link rel="preconnect" href="https://fonts.googleapis.com">')
# base url + share permission
rep("const LIVE_BASE='https://claude.ai/artifact/QKbyH9WG1uKarGm1VrZAkW';",
 "const LIVE_BASE=location.origin+location.pathname;let FB=null,FBUSER=null;")
# firebase layer inserted before payload()
FBCODE=r'''
const FBV='12.0.0',FBU=m=>`https://www.gstatic.com/firebasejs/${FBV}/firebase-${m}.js`;
async function fbInit(){
  if(FB)return FB;const cfg=window.FB_CONFIG;if(!cfg||!cfg.databaseURL)return null;
  const [A,D,U]=await Promise.all([import(FBU('app')),import(FBU('database')),import(FBU('auth'))]);
  const app=A.initializeApp(cfg),db=D.getDatabase(app),auth=U.getAuth(app);
  if(cfg.emu){D.connectDatabaseEmulator(db,'127.0.0.1',cfg.emu.db);U.connectAuthEmulator(auth,'http://127.0.0.1:'+cfg.emu.auth,{disableWarnings:true})}
  FB={A,D,U,app,db,auth,url:cfg.databaseURL.replace(/\/$/,'')};
  return FB;
}
function makeDBH(f){
  const ref=p=>f.D.ref(f.db,p);
  return {doc:p=>({
    set:v=>f.D.set(ref(p),{owner:FBUSER.uid,club:MYCLUB||null,upd:v.upd,status:v.status,s:JSON.stringify(v.state)}),
    delete:()=>f.D.remove(ref(p))
  })};
}
async function fbAuthWatch(){
  const f=await fbInit().catch(()=>null);if(!f)return;
  f.U.onAuthStateChanged(f.auth,async u=>{
    FBUSER=u||null;ISOWNER=false;DBH=null;
    if(u){try{const sn=await f.D.get(f.D.ref(f.db,'analysts/'+u.uid));ISOWNER=sn.val()===true}catch(e){ISOWNER=false}if(ISOWNER)DBH=makeDBH(f)}
    if(scr==='track')render();else renderHome();
  });
}
function loginSheet(msg){
  if(!window.FB_CONFIG){sheet(`<h2>Accesso analista</h2><p>La diretta non è ancora configurata su questo sito.</p><div class="r"><button data-a="cancel">Chiudi</button></div>`);return}
  if(FBUSER){sheet(`<h2>Accesso analista</h2><p>Sei collegato come <b>${esc(FBUSER.email||'')}</b>.${ISOWNER?' Puoi avviare la diretta dalle impostazioni di una partita.':' Questo account non è ancora abilitato a pubblicare la diretta.'}</p><div class="r"><button data-a="cancel">Chiudi</button><button class="dan" data-a="logout">Esci</button></div>`);return}
  sheet(`<h2>Accesso analista</h2><p>Serve solo a chi registra la partita, per pubblicare la diretta. Il pubblico non deve accedere.</p>
  <label for="lgE">Email</label><input id="lgE" type="email" autocomplete="username" autocapitalize="off" spellcheck="false">
  <label for="lgP">Password</label><input id="lgP" type="password" autocomplete="current-password">
  ${msg?`<p class="lgerr">${esc(msg)}</p>`:''}
  <div class="r"><button data-a="cancel">Annulla</button><button class="pri" data-a="login">Accedi</button></div>`);
}
async function doLogin(b){
  const e=$('lgE').value.trim(),pw=$('lgP').value;if(!e||!pw)return;
  b.textContent='Accesso…';b.disabled=true;
  try{const f=await fbInit();await f.U.signInWithEmailAndPassword(f.auth,e,pw);closeSheet();toast('Accesso effettuato',false)}
  catch(x){loginSheet('Email o password non corrette, oppure connessione assente.')}
}
async function doLogout(){try{const f=await fbInit();await f.U.signOut(f.auth)}catch(e){}closeSheet();toast('Disconnesso',false)}
function blobSave(name,data){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
'''
rep("function payload(it){", FBCODE+"function payload(it){")
# share sheet texts
rep("<p>La condivisione è disponibile solo per chi gestisce la pagina, aprendola da Claude.</p>",
 "<p>Per pubblicare la diretta accedi come analista dal Menu della home.</p>")
rep("<p>Per aprirlo serve un account Claude (anche gratuito), e la pagina deve essere resa pubblica da te dal menu Condividi di Claude.</p>\n","<p>Non serve nessun account per guardare.</p>\n")
rep("<p>Se il link pubblico che ti mostra Claude è diverso, incollalo qui sopra: il QR si aggiorna. Con la partita conclusa","<p>Con la partita conclusa")
# spectator: firebase realtime + REST polling fallback
old_start="    let db=null;try{db=await window.claude.use('db')}catch(e){}"
i=s.index(old_start)
# find end of spectate function: last '\n}\n' before j
k=s.index("\n  })();\n}\nfunction pauseClock",i)
SPECCODE=r'''    const cfg=window.FB_CONFIG;
    if(!cfg||!cfg.databaseURL){clearTimeout(tm);setT('Diretta non disponibile su questo sito.');return}
    const base=cfg.databaseURL.replace(/\/$/,'');let ended=false,lastUpd=0,poll=null;
    const apply=x=>{
      if(x==null){clearTimeout(tm);setT(got?"La diretta è stata interrotta dall'analista.":'Diretta non trovata o interrotta.');return}
      let st=null;try{st={state:JSON.parse(x.s)}}catch(e){}
      const d=cleanState(st);if(!d){setT('Dati della diretta non leggibili.');return}
      if(typeof x.upd==='number'&&x.upd<lastUpd)return;lastUpd=x.upd||0;
      got=true;clearTimeout(tm);S=d;CUR.d=d;applyColors();
      const t=new Date(typeof x.upd==='number'?x.upd:Date.now()).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
      setT(x.status==='ended'?`Partita terminata · aggiornato alle ${t}`:`● In diretta · aggiornato alle ${t}`);
    };
    const startPoll=()=>{if(poll)return;const go=async()=>{try{const r=await fetch(`${base}/live/${code}.json`,{cache:'no-store'});if(r.ok)apply(await r.json())}catch(e){}};go();poll=setInterval(go,10000)};
    const fb=setTimeout(startPoll,8000);
    try{
      const f=await fbInit();
      f.D.onValue(f.D.ref(f.db,'live/'+code),sn=>{clearTimeout(fb);if(poll){clearInterval(poll);poll=null}apply(sn.val())},()=>startPoll());
    }catch(e){startPoll()}'''
s=s[:i]+SPECCODE+s[k:]
# boot: replace claude db/user with firebase
rep("""    try{Promise.resolve(window.claude&&window.claude.use&&window.claude.use('downloads')).then(x=>{DL=x||null}).catch(()=>{})}catch(e){}
    (async()=>{
      try{DBH=await window.claude.use('db')}catch(e){DBH=null}
      try{const u=await window.claude.use('user');ISOWNER=!!(u&&await u.isOwner())}catch(e){ISOWNER=false}
      if(scr==='track')render();else renderHome();
    })();""","""    DL={save:async o=>blobSave(o.filename,o.data)};
    fbAuthWatch();""")
# actions
rep("    if(a==='hsettings')return openSettings();","    if(a==='hsettings')return openSettings();\n    if(a==='alogin')return loginSheet();\n    if(a==='login')return doLogin(b);\n    if(a==='logout')return doLogout();")
# menu entry
rep("""  <p>Le partite sono salvate su questo telefono: le ritrovi nella home anche dopo aver chiuso la pagina.</p>
  <div class="r"><button class="pri" data-a="cancel">Fatto</button></div>`);""","""  <h3>Diretta</h3>
  <div class="r" style="margin-top:6px"><button data-a="alogin">${FBUSER?'Accesso analista: '+esc(FBUSER.email||''):'Accesso analista'}</button></div>
  <p>Le partite sono salvate su questo telefono: le ritrovi nella home anche dopo aver chiuso la pagina.</p>
  <div class="r"><button class="pri" data-a="cancel">Fatto</button></div>`);""")
rep("window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});","start({});")
open(p,'w',encoding='utf-8').write(s)
print('ok')
