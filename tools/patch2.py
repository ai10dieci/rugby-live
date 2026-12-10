import sys,os
p=sys.argv[1];s=open(p).read()
blk=open(os.path.expanduser('~/scripts/auth_block.js')).read()
a=s.index('async function fbAuthWatch(){');b=s.index('function blobSave(')
s=s[:a]+blk+s[b:]
def rep(x,y):
    global s
    assert s.count(x)==1,x;s=s.replace(x,y)
rep("    if(a==='login')return doLogin(b);","    if(a==='login')return doLogin(b,false);\n    if(a==='signup')return doLogin(b,true);\n    if(a==='aregister')return loginSheet('',true);\n    if(a==='pwreset')return doReset();\n    if(a==='recheck')return recheck();\n    if(a==='admin')return adminSheet();")
rep("    if(b.dataset.cs){","    if(b.dataset.approve)return setAnalyst(b.dataset.approve,true);\n    if(b.dataset.revoke)return setAnalyst(b.dataset.revoke,false);\n    if(b.dataset.cs){")
rep("${FBUSER?'Accesso analista: '+esc(FBUSER.email||''):'Accesso analista'}","${FBUSER?(ISADMIN?'Amministratore: ':'Account: ')+esc(FBUSER.email||''):'Accesso analista'}")
rep(".lgerr{",".adr{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid rgba(127,127,127,.2)}.adr span{display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere}.adr small{opacity:.7;font-size:.85em}.adr .r{margin:0;flex:none;display:block}.adr .r button{padding:0 18px;min-height:42px}\n.lgerr{")
s=s.replace('`<button class="dan" data-revoke="${esc(id)}">Revoca</button>`','`<span class="r"><button class="dan" data-revoke="${esc(id)}">Revoca</button></span>`').replace('`<button class="pri" data-approve="${esc(id)}">Approva</button>`','`<span class="r"><button class="pri" data-approve="${esc(id)}">Approva</button></span>`')
open(p,'w').write(s)
print('ok2')
