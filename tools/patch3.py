# Spettatori della diretta: presenza (ora) e visualizzazioni uniche, visibili solo a chi registra.
import sys
p=sys.argv[1];s=open(p,encoding='utf-8').read()
def rep(a,b,cnt=1):
    global s
    n=s.count(a)
    assert n==cnt,(n,a[:80])
    s=s.replace(a,b)
# CSS
rep("#qShare[hidden]{display:none}",
 "#qShare[hidden]{display:none}#qShare .vw{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:700;letter-spacing:0;white-space:nowrap;font-variant-numeric:tabular-nums}#qShare .vw[hidden]{display:none}#qShare .vw i{display:inline-flex;align-items:center;gap:2px;font-style:normal}#qShare .vw svg{width:12px;height:12px}#qShare.vwon>svg{display:none}.vwl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0 12px}.vwl div{background:var(--track);border-radius:12px;padding:10px 12px}.vwl b{display:block;font:700 26px/1 'Barlow Condensed',sans-serif}.vwl small{color:var(--mute)}")
# button markup: counter between icon and label
rep('stroke-linejoin="round"/></svg><span>Live</span></button>',
 'stroke-linejoin="round"/></svg><span class="vw" id="vwc" hidden></span><span>Live</span></button>')
# board refresh
rep("$('qShare').lastChild.textContent=CUR.live?'LIVE':'Live';\n",
 "$('qShare').lastChild.textContent=CUR.live?'LIVE':'Live';watchViews();\n")
# viewer counters: logic
rep("function blobSave(",r'''// ---- spettatori della diretta ----
const VW={code:null,off:null,on:0,v:0};
const EYE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/></svg>';
const PERS='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="4" fill="currentColor"/><path d="M4 21c.6-4.6 3.8-7 8-7s7.4 2.4 8 7Z" fill="currentColor"/></svg>';
function watchViews(){
  const code=(scr==='track'&&CUR&&CUR.live&&canShare()&&!CUR.demo&&FB)?CUR.live:null;
  if(code!==VW.code){
    if(VW.off){try{VW.off()}catch(e){}}VW.off=null;VW.code=code;VW.on=0;VW.v=0;
    if(code){const it=CUR;VW.off=FB.D.onValue(FB.D.ref(FB.db,'livestats/'+code),sn=>{
      const x=sn.val()||{};VW.on=Object.keys(x.on||{}).length;VW.v=Object.keys(x.v||{}).length;
      const o=it.vw||{v:0,pk:0};if(it.live===code&&(VW.v>(o.v||0)||VW.on>(o.pk||0))){it.vw={v:Math.max(VW.v,o.v||0),pk:Math.max(VW.on,o.pk||0)};save()}
      showViews()},()=>{VW.off=null;setTimeout(()=>{if(VW.code===code&&!VW.off){VW.code=null;watchViews()}},3000)})}
  }
  showViews();
}
function showViews(){
  const el=$('vwc');if(!el)return;const on=!!VW.code;
  el.hidden=!on;$('qShare').classList.toggle('vwon',on);
  if(on){el.innerHTML=`<i title="Spettatori collegati ora">${PERS}${VW.on}</i><i title="Visualizzazioni uniche">${EYE}${VW.v}</i>`;
    $('qShare').setAttribute('aria-label',`Diretta condivisa: ${VW.on} spettatori collegati ora, ${VW.v} visualizzazioni uniche`)}
  else $('qShare').setAttribute('aria-label','Condividi la live con il pubblico');
  const b=$('vwbox');if(b)b.innerHTML=vwHtml();
}
function vwHtml(){
  const t=CUR&&CUR.vw||{};const on=VW.code&&CUR&&VW.code===CUR.live;
  return `<div><b>${on?VW.on:0}</b><small>collegati ora</small></div><div><b>${Math.max(on?VW.v:0,t.v||0)}</b><small>visualizzazioni uniche${t.pk?`<br>massimo ${t.pk} insieme`:''}</small></div>`;
}
function trackView(f,code){
  const rnd=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');
  let vid='';try{vid=localStorage.getItem('rugbyStats.vid')||'';if(!/^[a-z0-9]{8,24}$/.test(vid)){vid=rnd(16);localStorage.setItem('rugbyStats.vid',vid)}}catch(e){vid=rnd(16)}
  const pid=rnd(16),ref=p=>f.D.ref(f.db,'livestats/'+code+'/'+p);
  let seen=[];try{seen=JSON.parse(localStorage.getItem('rugbyStats.seen')||'[]')}catch(e){}
  if(!seen.includes(code))f.D.set(ref('v/'+vid),f.D.serverTimestamp()).then(()=>{try{localStorage.setItem('rugbyStats.seen',JSON.stringify([code,...seen].slice(0,30)))}catch(e){}}).catch(()=>{});
  f.D.onValue(f.D.ref(f.db,'.info/connected'),c=>{if(c.val()!==true)return;
    f.D.onDisconnect(ref('on/'+pid)).remove().then(()=>f.D.set(ref('on/'+pid),true)).catch(()=>{})});
}
function blobSave(''')
# spectator registers presence + view once the live is found
rep("const apply=x=>{\n      if(x==null){",
 "let tv=false;const apply=x=>{\n      if(x!=null&&!tv&&FB){tv=true;trackView(FB,code)}\n      if(x==null){")
# share sheet shows the counters
rep("""  <p id="shst">${pubErr?""",
 """  <h3 style="margin:14px 0 6px">Spettatori</h3><div class="vwl" id="vwbox">${vwHtml()}</div>
  <p id="shst">${pubErr?""")
# keep the totals with the match (synced with the club)
rep("const ser=it=>JSON.stringify({id:it.id,at:it.at,st:it.st,end:it.end||null,live:it.live||null,d:it.d});",
 "const ser=it=>JSON.stringify({id:it.id,at:it.at,st:it.st,end:it.end||null,live:it.live||null,vw:it.vw||null,d:it.d});")
rep("if(r.live)it.live=r.live;","if(r.live)it.live=r.live;if(r.vw&&typeof r.vw.v==='number')it.vw={v:r.vw.v|0,pk:r.vw.pk|0};")
# home card: views of the live
rep("${fmtDate(it.at)}${sub}","${fmtDate(it.at)}${sub}${it.vw&&it.vw.v?` · ${it.vw.v} ${it.vw.v===1?'visualizzazione':'visualizzazioni'} live`:''}")
# leaving the match stops the counter listener
rep("function goHome(){pauseClock();scr='home';","function goHome(){pauseClock();scr='home';watchViews();")
open(p,'w',encoding='utf-8').write(s)
print('patch3 ok')
