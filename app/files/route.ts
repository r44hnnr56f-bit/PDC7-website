import {env} from '../local'
import {access,sql} from '../auth'
import {subjects,shanghai} from '../class'
const deny=()=>new Response('无权访问',{status:403})
async function user(req:Request){
 const u=await access(req)
 if(!u||u.role==='待审核'||(u.role!=='总管理员'&&await sql('SELECT n FROM counters WHERE key=?','maintenance').first('n')))return null
 return u
}
export async function POST(req:Request){
 const u=await user(req)
 if(!u||!['总管理员','管理员','课代表'].includes(u.role)||req.headers.get('x-class')!=='7')return deny()
 const fd=await req.formData(),v=(name:string)=>String(fd.get(name)||'').trim()
 const hw=v('kind')==='作业',files=fd.getAll('file') as File[],day=v('day')
 if(!files.length||files.length>(hw?6:1)||files.some(f=>!(f instanceof File)||!f.size||f.size>20971520)||files.reduce((n,f)=>n+f.size,0)>31457280)return new Response('请检查文件大小和数量',{status:400})
 if(hw){
 if(!/^\d{4}-\d\d-\d\d$/.test(day))return deny()
 for(const f of files){
 const b=new Uint8Array(await f.slice(0,3).arrayBuffer())
 if(b[0]!==255||b[1]!==216||b[2]!==255)return new Response('请重新选择照片',{status:400})
 }
 }else if(!/[.](pdf|docx?|pptx?|xlsx?|png|jpe?g|txt|zip)$/i.test(files[0].name)||!subjects.includes(v('subject')))return new Response('请检查格式或学科',{status:400})
 const keys:string[]=[]
 try{
 for(const f of files){const k=crypto.randomUUID();await env.BUCKET!.put(k,f.stream());keys.push(k)}
 if(hw)await sql("INSERT INTO posts(uid,kind,title,body,photos,transcript,day) VALUES(?,'作业',?,?,?,?,?)",u.uid,v('title').slice(0,60)||'每日作业',v('body').slice(0,3000),JSON.stringify(keys),v('transcript').slice(0,24000),day).run()
 else await sql("INSERT INTO posts(uid,kind,title,body,reply,day,subject) VALUES(?,'资料',?,?,?,?,?)",u.uid,files[0].name,Math.ceil(files[0].size/1024)+' KB',keys[0],shanghai(),v('subject')).run()
 }catch(e){if(keys.length)await env.BUCKET!.delete(keys);throw e}
 return new Response('ok')
}
export async function GET(req:Request){
 if(!await user(req))return deny()
 const params=new URL(req.url).searchParams,id=params.get('id'),photo=params.get('photo')
 const p=await sql("SELECT title,reply,photos,kind FROM posts WHERE removed=0 AND kind IN ('资料','作业') AND id=?",id).first<any>()
 if(!p)return deny()
 const image=p.kind==='作业'
 const key=image?(photo&&/^[0-5]$/.test(photo)?JSON.parse(p.photos)[Number(photo)]:null):p.reply
 const obj=key&&await env.BUCKET!.get(key)
 if(!obj)return new Response('文件不存在',{status:404})
 if(!image)await sql("INSERT INTO counters VALUES(?,1) ON CONFLICT(key) DO UPDATE SET n=n+1",'downloads').run()
 return new Response(obj.body,{headers:{'Content-Type':image?'image/jpeg':'application/octet-stream','Content-Disposition':image?'inline':"attachment; filename*=UTF-8''"+encodeURIComponent(p.title).replace(/'/g,'%27'),'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff'}})
}
