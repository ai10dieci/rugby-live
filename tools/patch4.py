# admin sees every club's matches: club name on home cards + club filter
import sys
p=sys.argv[1];s=open(p,encoding='utf-8').read()
def rep(a,b,cnt=1):
    global s
    n=s.count(a);assert n==cnt,(n,a[:80]);s=s.replace(a,b)
rep("const its=DB.items.filter(i=>!i.draft).sort((a,b)=>b.at-a.at);",
    "const its=DB.items.filter(i=>!i.draft&&homeOk(i)).sort((a,b)=>b.at-a.at);")
rep('<span class="ms">${fmtDate(it.at)}','<span class="ms">${clubTag(it)}${fmtDate(it.at)}')
rep('<div class="hl"><div class="hin">${live.length?','<div class="hl"><div class="hin">${clubFilter()}${live.length?')
rep("    if(b.dataset.club)return clubSheet(b.dataset.club);",
    "    if(b.dataset.hcl!==undefined){HCL=b.dataset.hcl;try{localStorage.setItem('rugbyStats.hcl',HCL)}catch(e){}renderHome();return}\n    if(b.dataset.club)return clubSheet(b.dataset.club);")
rep("</style>",".seg.hcl{flex-wrap:wrap;margin:4px 0 8px}.seg.hcl button{flex:1 1 auto;min-width:120px}\n</style>")
open(p,'w',encoding='utf-8').write(s)
print('patch4 ok')
