'use client'
import {readImages} from './readImage'
import {useState} from 'react'
import {InlineCoach} from './Coach'
import {subjects} from './class'
export function Category({value='其他'}:{value?:string}){
 return <label className="field">资料分类 <select name="subject" defaultValue={value}>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
}
export function Photos({p}:any){
 return p.count?<div className="photos">{Array.from({length:p.count},(_,j)=>{
 const url='/files?id='+p.id+'&photo='+j
 return <a key={j} href={url} target="_blank" rel="noreferrer"><img loading="lazy" src={url} alt={p.title+' 第'+(j+1)+'张'}/>查看大图 · {j+1}</a>
 })}</div>:<a href={'/files?id='+p.id} download>下载 {p.title}</a>
}
export function RecordView({p,data,run,admin,busy,canWrite}:any){
 const [working,setWorking]=useState(false)
 const [revision,bump]=useState(0)
 const [draft,setDraft]=useState(p.transcript||'')
 const hw=p.kind==='作业'
 async function replace(e:any){
   e.preventDefault()
   const form=e.currentTarget,fd=new FormData(form)
   if(!confirm(hw?'替换本条作业的全部图片并清空旧图片文字？':'用新文件替换当前附件？'))return
   setWorking(true)
   try{
     fd.set('replace',p.id);fd.set('kind',p.kind);fd.set('day',p.day);fd.set('subject',p.subject)
     if(hw)await readImages(fd,()=>{})
     const r=await fetch('/files',{method:'POST',headers:{'x-class':'7'},body:fd})
     if(!r.ok)throw Error(r.status===400?await r.text():'替换失败，HTTP '+r.status)
     form.reset();setDraft('');bump(x=>x+1);await run()
   }catch(err:any){alert(err.message)}finally{setWorking(false)}
 }
 async function recognize(photo:number){
   if(!confirm('将这张图片发送给阿里云百炼识别，可能产生费用。请确保不含姓名、联系方式等隐私信息。结果会追加到草稿，核对后再保存。'))return
   setWorking(true)
   try{
     const r=await fetch('/api',{method:'POST',headers:{'x-class':'7','Content-Type':'application/json'},body:JSON.stringify({action:'vision',id:p.id,photo})})
     const v=await r.json()
     if(!r.ok||!v.draft)throw Error(v.error||'未返回文字，请稍后再试')
     setDraft((old:string)=>[old,'第 '+(photo+1)+' 张',v.draft].filter(Boolean).join('\n'))
   }catch(err:any){alert(err.message)}finally{setWorking(false)}
 }
 return <div className="item">
 <div className="row"><strong>{p.pin?'置顶 · ':''}{p.kind==='资料'?p.subject+' · ':''}{p.title}</strong><small>{p.day}</small></div>
 <small>{p.kind}　{p.author||'班级事务办公室'}</small>
 <div className="body">{p.body}</div>
 {(!!p.count||p.kind==='资料')&&<Photos key={revision} p={p}/>}
 {!!p.count&&!!p.transcript&&<details><summary>查看图片识别文字 · 以图片为准</summary><div className="body">{p.transcript||'未识别到文字'}</div></details>}
 <InlineCoach data={data} p={p}/>
 {p.reply&&<blockquote>办公室回复　{p.reply}</blockquote>}
 {(admin||canWrite&&!!p.mine)&&['作业','资料','公告','日程'].includes(p.kind)&&<details><summary>{p.kind==='资料'?'编辑资料与替换文件':hw?'编辑作业与替换图片':'编辑内容'}</summary>
 <form onSubmit={e=>{e.preventDefault();const details=e.currentTarget.closest('details');run({action:'edit',id:p.id,...Object.fromEntries(new FormData(e.currentTarget))});if(details)details.open=false}}>
 {p.kind==='资料'?<><Category value={p.subject}/><label>文件名（保留扩展名）<input name="title" required maxLength={255} defaultValue={p.title}/></label></>:<><input required name="title" defaultValue={p.title} maxLength={60}/>{p.kind!=='公告'&&<input type="date" required name="day" defaultValue={p.day}/>}<textarea name="body" rows={3} defaultValue={p.body} maxLength={3000}/>{!!p.count&&<><p>图片文字（可手动补充，核对后保存）</p>{data.ai&&Array.from({length:p.count},(_,n)=><button type="button" key={n} disabled={busy||working} onClick={()=>recognize(n)}>{working?"处理中…":"通义识别第 "+(n+1)+" 张"}</button>)}<textarea rows={8} name="transcript" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={24000}/></>}</>}
 <button disabled={busy||working} className="primary">保存修改</button></form>
 {(hw||p.kind==='资料')&&<form onSubmit={replace}><p>单独替换附件，请先保存上面的文字修改。</p><input type="file" name="file" required multiple={hw} accept={hw?'image/*':'.pdf,.doc,.docx,.ppt,.pptx,.xlsx,.xls,.png,.jpg,.jpeg,.txt,.zip'}/><button disabled={busy||working}>{working?'处理中…':hw?'替换全部图片':'替换文件'}</button></form>}</details>}
 <div className="chips">
 {p.kind==='公告'&&admin&&<button disabled={busy} onClick={()=>run({action:'pin',id:p.id})}>{p.pin?'取消置顶':'置顶公告'}</button>}
 {p.kind==='咨询'&&admin&&<button disabled={busy} onClick={()=>{const reply=prompt('办公室回复',p.reply||'');if(reply?.trim())run({action:'reply',reply,id:p.id})}}>回复</button>}
 {(admin||!!p.mine)&&<button disabled={busy} onClick={()=>confirm('移入回收站？总管理员可恢复。')&&run({action:'delete',id:p.id})}>删除（移入回收站）</button>}</div>
 </div>
}
export function Management({data,run,busy}:any){
 const stat=(key:string)=>data.stats?.find((p:any)=>p.key===key)?.n||0
 function backup(){
 const content=data.posts.filter((p:any)=>['作业','资料','公告','日程'].includes(p.kind))
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'}));a.download='七班公示记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 return <><p>注册 {data.people.length+1} 人　访问 {stat('visits')} 次　资料下载 {stat('downloads')} 次</p>
 <details open={!!data.requests?.length}><summary>密码找回申请（{data.requests?.length}）</summary><p>请线下核实身份，在下方成员名单中重置密码。</p>{data.requests?.map((r:any)=><div className="row" key={r.uid}>{r.name}<button disabled={busy} onClick={()=>run({action:'dismiss',uid:r.uid})}>忽略</button></div>)}</details>
 <details><summary>维护与回收站（{data.trash?.length}）</summary><div className="chips"><button disabled={busy} onClick={()=>confirm('切换维护状态？维护期间只有总管理员能查看班级内容。')&&run({action:'maintenance',enabled:!data.maintenance})}>{data.maintenance?'结束维护':'开启维护'}</button><button onClick={backup}>导出公示文字与文件清单</button></div>
 {data.trash?.map((p:any)=><div className="row item" key={p.id}>{p.day} · {p.kind} · {p.title}<button disabled={busy} onClick={()=>run({action:'restore',id:p.id})}>恢复</button></div>)}</details></>
}

