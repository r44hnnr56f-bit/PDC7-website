import {activeModel,cloud,enabled,remaining} from '../cloud'
import {env} from '../local'
import {access,account,sql} from '../auth'
import {subjects} from '../class'
import {ask,key,today} from '../ask'
export async function POST(req:Request){
 const deny=()=>Response.json({error:'无权执行此操作，请刷新页面。'},{status:403})
 if(req.headers.get('x-class')!=='7')return deny()
 const q=await req.json() as Record<string,string>,u=await access(req)
 if(q.action==='recover'){
 if(typeof q.name==='string'&&q.name.trim())await sql("INSERT INTO requests(uid,at) SELECT uid,? FROM people WHERE name=? AND role!='总管理员' ON CONFLICT(uid) DO NOTHING",Date.now(),q.name.trim().normalize('NFC')).run()
 return Response.json({notice:'若账号存在，已通知总管理员。请线下核实身份后领取新密码。'})
 }
 const result=await account(req,q,u)
 if(result)return result
 if(!u)return deny()
 const {uid,role}=u
 q.stamp=today()
 const root=role==='总管理员',admin=root||role==='管理员',write=admin||role==='课代表'
 if(q.action==='maintenance'&&root)await sql("INSERT INTO counters(key,n) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET n=EXCLUDED.n",'maintenance',q.enabled?1:0).run()
 const maintenance=!!await sql('SELECT n FROM counters WHERE key=?','maintenance').first('n')
 if(maintenance&&!root)return Response.json({role,maintenance,posts:[],people:[]})
 if(q.action==='visit'&&role!=='待审核'){await sql("INSERT INTO counters VALUES(?,1) ON CONFLICT(key) DO UPDATE SET n=counters.n+1",'visits').run();return Response.json({ok:true})}
 if(root&&q.action==='dismiss')await sql('DELETE FROM requests WHERE uid=?',q.uid).run()
 const valid=(s:string,n:number)=>typeof s==='string'&&s.trim()&&s.length<=n
 if(q.action==='role'){
 if(!root||uid===q.uid||!['管理员','课代表','同学','待审核'].includes(q.role))return deny()
 await env.DB!.batch([sql("INSERT INTO audit(event,at) SELECT name||' · '||role||' → '||?,? FROM people WHERE uid=? AND role!='总管理员'",q.role,Date.now(),q.uid),sql("UPDATE people SET role=? WHERE uid=? AND role!='总管理员'",q.role,q.uid)])
 }
 if(q.action==='rotate'){
 if(!root)return deny()
 await env.DB!.batch([env.DB!.prepare('UPDATE invites SET code=upper(upper(substr(md5(random()::text),1,12))) WHERE id=1'),sql('INSERT INTO audit(event,at) VALUES(?,?)','更换班级邀请码',Date.now())])
 }
 if(role==='待审核')return Response.json({role,posts:[],people:[]})
 if(q.action==='history'){
 if(!root)return deny()
 const before=Number(q.before)||Number.MAX_SAFE_INTEGER
 const rows=(await sql('SELECT id,at,model,kind,status,input,output FROM calls WHERE id<? ORDER BY id DESC LIMIT 21',before).all()).results
 return Response.json({items:rows.slice(0,20),more:rows.length>20,left:await remaining()},{headers:{'Cache-Control':'no-store'}})
 }
 if(q.action==='vision'&&!write)return deny()
 if(q.action==='vision'||q.action==='testAI'||q.action==='cloud'||q.action==='switchAI')return cloud(q,u)
 if(q.action==='ask'&&valid(q.question,400))return Response.json(await ask(q.question,uid,q.context))
 if(q.action==='add'){
 if(!(q.kind==='意见'||q.kind==='日程'&&admin||q.kind==='咨询'||q.kind==='作业'&&write||q.kind==='公告'&&admin)||!valid(q.title,60)||!valid(q.body,3000)||!/^\d{4}-\d\d-\d\d$/.test(q.day))return deny()
 await sql("INSERT INTO posts(uid,kind,day,title,body) VALUES(?,?,?,?,?)",q.kind==='意见'?'anonymous':uid,q.kind,['日程','作业'].includes(q.kind)?q.day:q.stamp,q.title,q.body).run()
 }
 if(q.action==='pin'&&admin)await sql("UPDATE posts SET pin=1-pin WHERE id=? AND kind='公告'",q.id).run()
 if(q.action==='restore'&&root)await sql('UPDATE posts SET removed=0 WHERE id=?',q.id).run()
 if(q.action==='edit'){
 const post=await sql('SELECT * FROM posts WHERE id=? AND removed=0',q.id).first<any>()
 if(!post||!(admin||write&&post.uid===uid)||!['作业','公告','资料','日程'].includes(post.kind))return deny()
 if(post.kind==='资料'){
 if(!subjects.includes(q.subject)||!valid(q.title,255)||/[\\/\r\n]/.test(q.title)||q.title.split('.').pop()!==post.title.split('.').pop())return deny()
 await sql('UPDATE posts SET subject=?,title=? WHERE id=? AND removed=0',q.subject,q.title.trim(),q.id).run()
 }else{
 if(!valid(q.title,60)||typeof q.body!=='string'||q.body.length>3000||!/^\d{4}-\d\d-\d\d$/.test(q.day))return deny()
 await sql('UPDATE posts SET title=?,body=?,transcript=?,day=? WHERE id=?',q.title,q.body,post.kind==='作业'?String(q.transcript||'').slice(0,24000):'',post.kind==='公告'?post.day:q.day,q.id).run()
 }
 }
 if(q.action==='delete')await sql("UPDATE posts SET removed=? WHERE id=? AND (uid=? OR ?=1)",1,q.id,uid,+admin).run()
 if(q.action==='reply'&&admin&&valid(q.reply,3000))await sql("UPDATE posts SET reply=? WHERE id=? AND kind='咨询'",q.reply,q.id).run()
 const posts=(await sql(`SELECT p.id,kind,title,body,day,subject,pin,transcript,jsonb_array_length(photos) AS count,CASE WHEN kind='咨询' THEN reply END AS reply,p.uid=? AS mine,CASE WHEN kind='意见' THEN '匿名' ELSE a.name END AS author FROM posts p LEFT JOIN people a ON p.uid=a.uid WHERE removed=0 AND (kind!='咨询' OR p.uid=? OR ?=1) AND (kind!='意见' OR ?=1) ORDER BY pin DESC,p.id DESC`,uid,uid,+admin,+admin).all()).results
 const extra=root?{trash:(await env.DB!.prepare("SELECT id,title,kind,day FROM posts WHERE removed>0 ORDER BY removed DESC").all()).results,stats:(await env.DB!.prepare("SELECT * FROM counters").all()).results,requests:(await env.DB!.prepare('SELECT r.uid,p.name FROM requests r JOIN people p ON r.uid=p.uid').all()).results}:{}
 return Response.json({...extra,maintenance,role,name:u.name,ai:await enabled(),cloudSetup:root?{ready:!!key(),model:await activeModel(),remaining:await remaining()}:undefined,posts,audit:root?(await env.DB!.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 30').all()).results:[],invite:root?await env.DB!.prepare('SELECT code FROM invites WHERE id=1').first('code'):undefined,people:root?(await env.DB!.prepare("SELECT p.uid,p.name,p.role FROM people p JOIN accounts a ON p.uid=a.uid WHERE role!='总管理员'").all()).results:[]})
}

