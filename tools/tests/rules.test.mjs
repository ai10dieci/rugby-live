import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {ref,set,get,remove} from 'firebase/database';
import fs from 'fs';
const env=await initializeTestEnvironment({projectId:'demo-rugby',database:{host:'127.0.0.1',port:9000,rules:fs.readFileSync('database.rules.json','utf8')}});
await env.withSecurityRulesDisabled(async c=>{const db=c.database();
  await set(ref(db,'admins/ADM'),true);
  await set(ref(db,'clubs/c1'),{name:'Club Uno',at:1});await set(ref(db,'clubs/c2'),{name:'Club Due',at:1});
  await set(ref(db,'members/c1/MGR'),{role:'manager',email:'m@x'});
  await set(ref(db,'members/c1/AN'),{role:'analyst',email:'a@x'});
  await set(ref(db,'members/c1/ST'),{role:'staff',email:'s@x'});
  await set(ref(db,'members/c2/AN2'),{role:'analyst',email:'a2@x'});
});
const db=uid=>uid?env.authenticatedContext(uid).database():env.unauthenticatedContext().database();
const M={owner:'AN',upd:1,s:'{}'};
let n=0,bad=0;const t=async(name,p,exp)=>{n++;try{await (exp?assertSucceeds(p):assertFails(p))}catch(e){bad++;console.log('FAIL',name,e.message.slice(0,120))}};
// clubs
await t('anon read clubs',get(ref(db(),'clubs')),false);
await t('user read clubs',get(ref(db('NEW'),'clubs')),true);
await t('user create club',set(ref(db('NEW'),'clubs/c9'),{name:'x',at:1}),false);
await t('admin create club',set(ref(db('ADM'),'clubs/c3'),{name:'Tre',at:1}),true);
// signup
await t('new user profile',set(ref(db('NEW'),'users/NEW'),{email:'n@x',at:1,club:'c1'}),true);
await t('profile bad club',set(ref(db('NEW'),'users/NEW'),{email:'n@x',at:1,club:'zz'}),false);
await t('other profile',set(ref(db('NEW'),'users/AN'),{email:'n@x',at:1}),false);
await t('request own',set(ref(db('NEW'),'requests/c1/NEW'),{email:'n@x',at:1}),true);
await t('request other',set(ref(db('NEW'),'requests/c1/X'),{email:'n@x',at:1}),false);
await t('member re-request',set(ref(db('ST'),'requests/c1/ST'),{email:'s@x',at:1}),false);
await t('user read requests',get(ref(db('NEW'),'requests/c1')),false);
await t('staff read requests',get(ref(db('ST'),'requests/c1')),false);
await t('mgr read requests',get(ref(db('MGR'),'requests/c1')),true);
await t('mgr other club requests',get(ref(db('MGR'),'requests/c2')),false);
// approvals
await t('self approve',set(ref(db('NEW'),'members/c1/NEW'),{role:'analyst',email:'n'}),false);
await t('analyst approve',set(ref(db('AN'),'members/c1/NEW'),{role:'staff',email:'n'}),false);
await t('mgr approve staff',set(ref(db('MGR'),'members/c1/NEW'),{role:'staff',email:'n'}),true);
await t('mgr make manager',set(ref(db('MGR'),'members/c1/NEW'),{role:'manager',email:'n'}),false);
await t('mgr other club',set(ref(db('MGR'),'members/c2/NEW'),{role:'staff',email:'n'}),false);
await t('mgr delete request',remove(ref(db('MGR'),'requests/c1/NEW')),true);
await t('admin make manager',set(ref(db('ADM'),'members/c2/NEW2'),{role:'manager',email:'n'}),true);
await t('bad role',set(ref(db('ADM'),'members/c2/NEW3'),{role:'boss',email:'n'}),false);
await t('member read own',get(ref(db('ST'),'members/c1/ST')),true);
await t('staff read members list',get(ref(db('ST'),'members/c1')),false);
// matches
await t('analyst write match',set(ref(db('AN'),'matches/c1/m1'),M),true);
await t('mgr write match',set(ref(db('MGR'),'matches/c1/m2'),{...M,owner:'MGR'}),true);
await t('staff write match',set(ref(db('ST'),'matches/c1/m3'),M),false);
await t('staff read matches',get(ref(db('ST'),'matches/c1')),true);
await t('new member staff read',get(ref(db('NEW'),'matches/c1')),true);
await t('other club read',get(ref(db('AN2'),'matches/c1')),false);
await t('other club write',set(ref(db('AN2'),'matches/c1/m4'),M),false);
await t('anon read matches',get(ref(db(),'matches/c1')),false);
await t('admin read any',get(ref(db('ADM'),'matches/c1')),true);
await t('analyst delete',remove(ref(db('AN'),'matches/c1/m2')),true);
// live
const L=(o,c)=>({owner:o,club:c,upd:1,s:'{}'});
await t('analyst live',set(ref(db('AN'),'live/abc'),L('AN','c1')),true);
await t('anon read live',get(ref(db(),'live/abc')),true);
await t('staff live',set(ref(db('ST'),'live/def'),L('ST','c1')),false);
await t('analyst other club live',set(ref(db('AN'),'live/ghi'),L('AN','c2')),false);
await t('other analyst overwrite',set(ref(db('MGR'),'live/abc'),L('MGR','c1')),false);
await t('owner delete live',remove(ref(db('AN'),'live/abc')),true);
await t('admin live no club',set(ref(db('ADM'),'live/adm'),{owner:'ADM',upd:1,s:'{}'}),true);
await t('anon write live',set(ref(db(),'live/zz'),L('x','c1')),false);
// removal
await t('mgr remove analyst',remove(ref(db('MGR'),'members/c1/AN')),true);
await t('removed analyst write',set(ref(db('AN'),'matches/c1/m5'),M),false);
await t('mgr remove self',remove(ref(db('MGR'),'members/c1/MGR')),false);
console.log(`${n-bad}/${n} passed`);await env.cleanup();process.exit(bad?1:0);
