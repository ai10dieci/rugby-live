import json,os
ADM="root.child('admins').child(auth.uid).val() === true"
def role(c): return f"root.child('members').child({c}).child(auth.uid).child('role').val()"
def mgr(c): return f"{role(c)} === 'manager'"
def mem(c): return f"root.child('members').child({c}).child(auth.uid).exists()"
def wr(c): return f"({role(c)} === 'staff' || {role(c)} === 'analyst' || {role(c)} === 'manager')"
WN=wr("newData.child('club').val()");WD=wr("data.child('club').val()")
R={"rules":{
 ".read":False,".write":False,
 "admins":{"$uid":{".read":"auth != null && auth.uid === $uid"}},
 "clubs":{".read":"auth != null","$cid":{".write":f"auth != null && {ADM}",".validate":"!newData.exists() || (newData.child('name').isString() && newData.child('name').val().length > 0 && newData.child('name').val().length <= 50)"}},
 "users":{"$uid":{".read":f"auth != null && (auth.uid === $uid || {ADM})",".write":f"auth != null && (auth.uid === $uid || {ADM})",
   ".validate":"!newData.exists() || (newData.child('email').isString() && newData.child('email').val().length < 200 && newData.child('at').isNumber() && (!newData.child('club').exists() || root.child('clubs').child(newData.child('club').val()).exists()))"}},
 "clubreq":{".read":f"auth != null && {ADM}","$uid":{".read":"auth != null && auth.uid === $uid",".write":f"auth != null && (auth.uid === $uid || {ADM})",
   ".validate":"!newData.exists() || (newData.child('name').isString() && newData.child('name').val().length > 0 && newData.child('name').val().length <= 50 && newData.child('email').isString() && newData.child('at').isNumber())"}},
 "requests":{".read":f"auth != null && {ADM}","$cid":{".read":f"auth != null && ({ADM} || {mgr('$cid')})","$uid":{".read":"auth != null && auth.uid === $uid",
   ".write":f"auth != null && ((auth.uid === $uid && !{mem('$cid').replace('auth.uid','$uid')}) || {ADM} || {mgr('$cid')})",
   ".validate":"!newData.exists() || (root.child('clubs').child($cid).exists() && newData.child('email').isString() && newData.child('email').val().length < 200 && newData.child('at').isNumber() && (!newData.child('role').exists() || newData.child('role').val() === 'staff' || newData.child('role').val() === 'manager'))"}}},
 "members":{"$cid":{".read":f"auth != null && ({ADM} || {mgr('$cid')})","$uid":{
   ".read":"auth != null && auth.uid === $uid",
   ".write":f"auth != null && ({ADM} || ({mgr('$cid')} && auth.uid !== $uid && data.child('role').val() !== 'manager' && newData.child('role').val() !== 'manager'))",
   ".validate":"!newData.exists() || ((newData.child('role').val() === 'staff' || newData.child('role').val() === 'manager') && newData.child('email').isString())"}}},
 "matches":{"$cid":{".read":f"auth != null && ({ADM} || {mem('$cid')})","$mid":{
   ".write":f"auth != null && ({ADM} || {wr('$cid')})",
   ".validate":"!newData.exists() || (newData.child('s').isString() && newData.child('s').val().length < 900000 && newData.child('upd').isNumber() && newData.child('owner').isString())"}}},
 "livestats":{"$code":{
   ".read":f"auth != null && ({ADM} || root.child('live').child($code).child('owner').val() === auth.uid || (root.child('live').child($code).child('club').isString() && {wr("root.child('live').child($code).child('club').val()")}))",
   "on":{"$pid":{".write":"$pid.matches(/^[a-z0-9]{8,24}$/) && (!newData.exists() || root.child('live').child($code).exists())",".validate":"newData.val() === true"}},
   "v":{"$vid":{".write":"$vid.matches(/^[a-z0-9]{8,24}$/) && !data.exists() && root.child('live').child($code).exists()",".validate":"newData.isNumber() && newData.val() <= now"}}}},
 "live":{"$code":{".read":True,
   ".write":f"auth != null && ({ADM} || ((!data.exists() || data.child('owner').val() === auth.uid) && ((newData.exists() && {WN}) || (!newData.exists() && {WD}))))",
   ".validate":"!newData.exists() || (newData.child('owner').val() === auth.uid && newData.child('s').isString() && newData.child('s').val().length < 500000 && newData.child('upd').isNumber())"}}
}}
open(os.path.expanduser('~/site/database.rules.json'),'w').write(json.dumps(R,indent=2)+'\n')
print(R['rules']['requests']['$cid']['$uid']['.write'])
