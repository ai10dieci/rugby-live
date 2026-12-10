import sys,os
p=sys.argv[1];s=open(p).read()
blk=open(os.path.expanduser('~/scripts/auth_block.js')).read()
a=s.index('async function fbAuthWatch(){');b=s.index('function blobSave(')
s=s[:a]+blk+s[b:]
def rep(x,y,cnt=1):
    global s
    assert s.count(x)==cnt,(s.count(x),x);s=s.replace(x,y)
rep("    if(a==='login')return doLogin(b);","""    if(a==='login')return doLogin(b,false);
    if(a==='signup')return doLogin(b,true);
    if(a==='aregister')return loginSheet('',true);
    if(a==='pwreset')return doReset();
    if(a==='recheck')return recheck();
    if(a==='clubs')return clubsSheet();
    if(a==='newclub')return newClub();
    if(a==='upload')return uploadLocal();
    if(a==='pickclub')return pickClubSheet();
    if(a==='newclubreq')return newClubReqSheet();
    if(a==='sendclubreq')return sendClubReq();""")
rep("    if(b.dataset.cs){","""    if(b.dataset.pick)return pickRoleSheet(b.dataset.pick);
    if(b.dataset.req)return pickClub(b.dataset.req);
    if(b.dataset.mkclub)return clubReqAct('mk',b.dataset.mkclub);
    if(b.dataset.rejclub)return clubReqAct('rej',b.dataset.rejclub);
    if(b.dataset.club)return clubSheet(b.dataset.club);
    for(const k of ['appr','rej','role','rmm','join'])if(b.dataset[k])return clubAct(k,b.dataset[k]);
    if(b.dataset.cs){""")
rep("${FBUSER?'Accesso analista: '+esc(FBUSER.email||''):'Accesso analista'}","${FBUSER?'Account: '+esc(FBUSER.email||'')+(CLUBNAME?' · '+esc(CLUBNAME):''):'Accedi o registrati'}")
rep("<h3>Diretta</h3>","<h3>Club e diretta</h3>")
rep(".lgerr{",".adr{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid rgba(127,127,127,.2)}.adr>span:first-child{display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere}.adr small{opacity:.7;font-size:.85em}.adr .adb{margin:0;flex:none;display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;max-width:62%}.adr .adb button{padding:0 12px;min-height:40px}\n.lgerr{")
# cloud sync hooks
rep("function save(){if(SPEC)return;schedulePub();","function save(){if(SPEC)return;schedulePub();scheduleSync();")
rep("const RO=()=>!!CUR&&CUR.st==='done';","const RO=()=>!!CUR&&(CUR.st==='done'||roItem(CUR));")
rep("function pauseClock(){if(CUR&&CUR.st==='live'){","function pauseClock(){if(CUR&&CUR.st==='live'&&!roItem(CUR)){")
rep("CUR={id:'m'+Date.now(),at:Date.now(),st:'live',draft:true,d};","CUR={id:'m'+Date.now(),at:Date.now(),st:'live',draft:true,d};if(MYCLUB&&ROLE&&isWriter())CUR.club=MYCLUB;")
rep("${it.st==='live'?' · tocca per riprendere':''}","${it.st==='live'?(roItem(it)?' · tocca per vedere':' · tocca per riprendere'):''}")
rep("<button class=\"mx\" data-delm=\"${esc(it.id)}\"","${roItem(it)?'':`<button class=\"mx\" data-delm=\"${esc(it.id)}\"")
i=s.index("${roItem(it)?'':`<button class=\"mx\" data-delm=")
j=s.index("</button>",i)+len("</button>")
s=s[:j]+"`}"+s[j:]
rep("if(it.live&&DBH)DBH.doc('live/'+it.live).delete().catch(()=>{});","if(it.live&&DBH)DBH.doc('live/'+it.live).delete().catch(()=>{});cloudDel(it);")
rep("CUR.demo?'Esempio':'Partita conclusa'","CUR.demo?'Esempio':CUR.st==='live'?'Partita in corso · sola lettura':'Partita conclusa'")
open(p,'w').write(s)
print('ok2')
s=open(p).read()
def rep2(x,y):
    global s
    assert s.count(x)==1,(s.count(x),x);s=s.replace(x,y)
rep2('<div class="htop"><button class="cb" data-a="hsettings">Menu</button></div>','<div class="htop">${window.FB_CONFIG?`<button class="cb${FBUSER?\'\':\' acc\'}" data-a="alogin">${FBUSER?\'Account\'+badge():\'Accedi\'}</button>`:\'\'}<button class="cb" data-a="hsettings">Menu</button></div>')
rep2('.htop{display:flex;justify-content:flex-end;margin-bottom:10px}','.htop{display:flex;justify-content:flex-end;gap:8px;margin-bottom:10px}.bdg{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;margin-left:6px;border-radius:10px;background:#e5383b;color:#fff;font-size:12px;font-weight:700;line-height:1;vertical-align:middle}.htop .cb.acc{background:var(--acc);color:var(--onacc);border-color:var(--acc)}')
open(p,'w').write(s)
print('ok3')

s=open(p).read()
rep2('<body class="home">','<body class="home"><div id="gate"><div class="gin"><div class="ghd"><div class="glo">🏉</div><h1>Statistiche rugby</h1><p>Le statistiche della tua squadra in tempo reale, condivise con lo staff del club.</p></div><div class="gcd"><p class="gtx">Caricamento…</p><div class="gfm sheet" hidden></div></div><p class="gft">Segui una diretta? Non serve accedere: apri il link che ti hanno condiviso.</p></div></div>')
rep2("const b=ev.target.closest('button');if(!b)return;","const b=ev.target.closest('button');if(!b)return;if(typeof GATED==='function'&&GATED()&&!b.closest('#gate,#ov'))return;")
rep2("[hidden]{display:none}","[hidden]{display:none}#gate{position:fixed;inset:0;z-index:8;background:var(--bg);color:var(--ink);display:flex;align-items:center;justify-content:center;padding:24px}#gate[hidden]{display:none}#gate{overflow:auto;align-items:flex-start}#gate .gin{width:100%;max-width:420px;margin:auto}#gate .ghd{background:#12141a;color:var(--chalk);border-radius:22px 22px 0 0;padding:28px 24px 22px;text-align:center}#gate .glo{width:56px;height:56px;margin:0 auto 10px;border-radius:16px;background:var(--acc);display:flex;align-items:center;justify-content:center;font-size:30px}#gate .ghd h1{margin:0 0 8px;font-size:24px}#gate .ghd p{margin:0;opacity:.75;line-height:1.45}#gate .gcd{background:var(--panel);border:1px solid var(--line);border-top:0;border-radius:0 0 22px 22px;padding:20px 22px 22px;box-shadow:0 12px 32px var(--shc)}#gate .gcd .gtx{color:var(--mute);text-align:center;margin:8px 0}#gate .gfm.sheet{background:none;width:auto;padding:0;max-height:none;border-radius:0;box-shadow:none;overflow:visible}#gate .gfm h2{margin:0 0 6px}#gate .gft{color:var(--mute);text-align:center;font-size:14px;line-height:1.4;margin:16px 8px 0}body.gated{overflow:hidden}.toast:not(.show){visibility:hidden}")
open(p,'w').write(s)
s=open(p).read()
rep2("  if(mm)SPEC=true;\n","  if(mm)SPEC=true;\n  gate();\n")
open(p,'w').write(s)
