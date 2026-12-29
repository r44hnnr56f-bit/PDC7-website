import {timingSafeEqual} from 'node:crypto'
import {env} from './local'
export const sql=(s:string,...v:unknown[])=>env.DB!.prepare(s).bind(...v)
const enc=new TextEncoder()
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
const digest=async(t:string)=>hex(await crypto.subtle.digest('SHA-256',enc.encode(t)))
async function derive(pass:string,salt:string){
 const key=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits'])
 return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:100000},key,256))
}
const token=(req:Request)=>req.headers.get('cookie')?.match(/(?:^|; *)__Host-class7=([^;]+)/)?.[1]||''
export async function access(req:Request){
 return await sql('SELECT p.uid,p.role,p.name FROM sessions s JOIN people p ON p.uid=s.uid WHERE token=? AND expires>?',await digest(token(req)),Date.now()).first<{uid:string,role:string,name:string}>()
}
const cookie=(t:string)=>({'Set-Cookie':'__Host-class7='+t+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+(t?604800:0),'Cache-Control':'no-store'})
export const fail=(error:string)=>Response.json({error},{status:400})
export async function account(req:Request,q:Record<string,string>,u:Awaited<ReturnType<typeof access>>){
 const action=q.action,name=typeof q.name==='string'?q.name.trim().normalize('NFC'):'',pass=q.pass
 if(action==='logout'){
 await sql('DELETE FROM sessions WHERE token=? OR expires<=?',await digest(token(req)),Date.now()).run()
 return Response.json({},{headers:cookie('')})
 }
 if(!u||['create','reset','change'].includes(action)){
 const first=!(await env.DB!.prepare('SELECT 1 FROM accounts LIMIT 1').first())
 const owner=first&&process.env.SETUP_CODE&&process.env.SETUP_CODE.length>=24&&q.setupCode===process.env.SETUP_CODE?{userId:'owner'}:null
 if(!action)return Response.json({setup:first})
 if(action==='setup'&&!owner)return fail('请核对服务器初始化码')
 if(!['setup','register','login','create','reset','change'].includes(action)||typeof pass!=='string'||pass.length<8||pass.length>128)return fail('密码请设置为 8–128 位。')
 if(action!=='login'){
 if(action==='setup'&&!owner||['create','reset'].includes(action)&&u?.role!=='总管理员'||action==='change'&&!u)return fail('没有操作权限')
 if(action==='register'&&(first||typeof q.invite!=='string'||!await sql('SELECT id FROM invites WHERE id=1 AND code=?',q.invite.trim().toUpperCase()).first()))return fail('邀请码无效，请向总管理员索取最新邀请码。')
 const salt=crypto.randomUUID(),hash=hex((await derive(pass,salt)).buffer as ArrayBuffer)
 if(action==='change'||action==='reset'){
 const uid=action==='change'?u!.uid:q.uid
 if(action==='reset'&&uid===u!.uid)return fail('请使用修改密码')
 await env.DB!.batch([sql('UPDATE accounts SET salt=?,hash=?,fails=0,until=0 WHERE uid=?',salt,hash,uid),sql('DELETE FROM sessions WHERE uid=?',uid),...(action==='reset'?[sql("DELETE FROM requests WHERE uid=?",uid),sql("INSERT INTO audit(event,at) SELECT name||' · 重置密码',? FROM people WHERE uid=?",Date.now(),uid)]:[])])
 return Response.json({done:true})
 }
 if(!name||name.length>30)return fail('请填写姓名，最多 30 字。')
 const id=owner?.userId||crypto.randomUUID(),role=owner?'总管理员':action==='create'&&q.role==='课代表'?'课代表':'同学'
 try{await env.DB!.batch([sql('INSERT INTO accounts(name,uid,salt,hash) VALUES(?,?,?,?)',name,id,salt,hash),sql('INSERT INTO people(uid,name,role) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET name=EXCLUDED.name,role=EXCLUDED.role',id,name,role)])}catch{return fail('姓名已使用，请加上学号区分。')}
 if(action==='create')return Response.json({done:true})
 }
 const a=await sql('SELECT * FROM accounts WHERE name=?',name).first<any>()
 const bad=()=>fail('姓名或密码错误，连续失败 5 次后请等 10 分钟。')
 if(a?.until>Date.now())return bad()
 const test=await derive(pass,a?.salt||crypto.randomUUID())
 if(!a||!timingSafeEqual(test,new Uint8Array(a.hash.match(/../g).map((v:string)=>parseInt(v,16))))){
 if(a)await sql('UPDATE accounts SET until=CASE WHEN fails>=4 THEN ? ELSE 0 END,fails=(fails+1)%5 WHERE name=?',Date.now()+600000,name).run()
 return bad()
 }
 const t=crypto.randomUUID()+crypto.randomUUID()
 await env.DB!.batch([sql('UPDATE accounts SET fails=0,until=0 WHERE name=?',name),sql('INSERT INTO sessions VALUES(?,?,?)',await digest(t),a.uid,Date.now()+604800000)])
 return Response.json({done:true},{headers:cookie(t)})
 }
}
