'use client'
import {Coach} from './Coach'
import {Weather} from './Weather'
import {subjects} from './class'
import {readImages} from './readImage'
import {Photos,Category,RecordView,Management} from './Extra'
import {useState,useEffect} from 'react'
import {Bot,FolderOpen,BookOpen,NotebookPen,Megaphone,MessagesSquare,Users,Plus,Inbox,RefreshCw} from 'lucide-react'
const tabs=['作业','公告','咨询','资料','助手','成员','日程','意见','搜索','简介'],icons=[NotebookPen,Megaphone,MessagesSquare,FolderOpen,Bot,Users]
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
export default function Page(){
 const [day,date]=useState(''),[i,tab]=useState(0),[data,set]=useState<any>({posts:[],people:[]}),[busy,wait]=useState(false),[error,msg]=useState(''),[open,show]=useState(false)
 const [chat,say]=useState<any[]>([]),[change,toggle]=useState(false)
 const form=(action:string,uid='')=>(e:any)=>{e.preventDefault();run({action,uid,...Object.fromEntries(new FormData(e.currentTarget))},day||today())}
 const password=<input name="pass" type="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="密码，至少 8 位"/>
 const username=<input name="name" required maxLength={30} placeholder="成员姓名" autoComplete="username"/>
 const [register,signup]=useState(false)
 const [category,choose]=useState('全部'),[term,search]=useState(''),[progress,report]=useState(''),[notice,note]=useState(''),[month,period]=useState(''),[refs,context]=useState('')
 const root=data.role==='总管理员',admin=root||data.role==='管理员',kind=tabs[i],list=i===5?(data.people??[]):(data.posts??[]).filter((p:any)=>i===8?term.trim()&&['作业','公告','资料','日程'].includes(p.kind)&&[p.title,p.body,p.day,p.subject,p.transcript,p.author].join(' ').toLowerCase().replace(/\s/g,'').includes(term.toLowerCase().replace(/\s/g,'')):p.kind===kind&&(i!==0||p.day===day)&&(i!==3||category==='全部'||p.subject===category)&&(i!==6||p.day.startsWith(month||today().slice(0,7)))).sort((a:any,b:any)=>i===6?a.day.localeCompare(b.day):0),can=admin||i===2||i===7||(i===0||i===3)&&data.role==='课代表'
 async function run(x:any={},d=day){
 wait(true);msg('');note('')
 try{const r=await fetch('/api',{method:'POST',headers:{'x-class':'7','Content-Type':'application/json'},body:JSON.stringify({day:d,stamp:today(),kind,context:refs,...x})})
 const result:any=await r.json()
 if(!r.ok){msg(result.error||'操作失败，请重试');return}
 if(['login','setup','register','logout','change'].includes(x.action)){say([]);try{localStorage.setItem('pdc7-session',String(Date.now()))}catch{}}
 if(x.action==='logout'||x.action==='change'&&result.done){location.reload();return}
 if(result.done){signup(false);say([]);toggle(false);await run({},d);return}
 if(result.notice){note(result.notice);return}
 if(result.draft&&x.action==='cloud'){say(prev=>[['通义千问 · '+x.prompt,result.draft,[]],...prev]);return}
 if(result.answer){if(x.jump)tab(4);context(result.context||'');say(prev=>[[x.question,result.answer,result.refs],...prev]);return}
 if(x.action==='add'&&i===7)note('匿名意见已提交。')
 if(x.action==='add'&&i===6)period(x.day.slice(0,7))
 if(x.action==='edit'){note('已保存修改。');if(i===3)choose(x.subject);if(i===0)d=x.day}
 if(x.action==='delete')note('已移入回收站。')
 if(x.action==='add'&&i===6)d=day
 if(!result.role||result.role==='待审核'){say([]);context('')};if(i===5&&result.role!=='总管理员')tab(0);set({posts:[],people:[],...result});date(d);show(false)
 }catch{msg('操作未完成，请检查网络和登录状态后重试。')}finally{wait(false)}
 }
 useEffect(()=>{
 const sync=()=>{say([]);location.reload()}
 const storage=(e:StorageEvent)=>{if(e.key==='pdc7-session')sync()}
 const back=(e:PageTransitionEvent)=>{if(e.persisted)sync()}
 window.addEventListener('storage',storage);window.addEventListener('pageshow',back)
 return ()=>{window.removeEventListener('storage',storage);window.removeEventListener('pageshow',back)}
 },[])
 useEffect(()=>{if(data.role&&data.role!=='待审核')fetch('/api',{method:'POST',headers:{'x-class':'7','Content-Type':'application/json'},body:JSON.stringify({action:'visit',day:today()})}).catch(()=>{})},[data.name])
 useEffect(()=>{run({},today())},[])
 return <><header><div><BookOpen size={29}/>高一七班班级事务办公室<small>{data.name} {data.role==='同学'?'普通学生':data.role||'PDC7'}</small>{data.role&&<button onClick={()=>toggle(!change)}>账号</button>}</div></header>
 <main><section><label>PDC7　 /　 CLASS 07</label><h1>班级事务中心</h1><span>{today().replaceAll('-',' / ')}　星期{'日一二三四五六'[new Date(today()).getUTCDay()]}</span>
 <Weather/>
 <div className="quote">{['今天弄懂的一道错题，就是明天多一分的底气。','先做最小的一步，给今天一个好开始。','把疑问写下来，带着它走进下一节课。','能把思路讲给同桌听，也是一种进步。','给自己留一点复盘的时间。','今天认真读过的每一页，都算数。','累了就歇一会儿，回来再解这道题。'][Math.floor(Date.parse(today())/86400000)%7]}</div></section>
 {notice&&<p role="status">{notice}</p>}
 {data.maintenance&&root&&<p>维护中 · 仅总管理员可访问</p>}
  {error&&<p role="alert">{error}</p>}
 {change&&data.role&&<article><div className="row">{data.name} · {data.role}<button className="primary" onClick={()=>run({action:'logout'})}>退出登录</button></div><form onSubmit={form('change')}>{password}<button disabled={busy}>修改密码并退出所有设备</button></form></article>}
 {!data.role?<article className="login"><h2>{!day?'正在连接…':data.setup?'设置总管理员账号':register?'学生注册':'成员登录'}</h2>{day&&<form onSubmit={form(data.setup?'setup':register?'register':'login')}>{data.setup&&<input name="setupCode" type="password" required placeholder="服务器初始化码"/>}{username}{register&&<input name="invite" placeholder="班级邀请码" required autoComplete="off"/>}{register||data.setup?password:<input type="password" autoComplete="current-password" name="pass" required placeholder="密码"/>}<button className="primary" disabled={busy}>{data.setup?'创建总管理员并登录':register?'注册并登录':'登录'}</button><p>{data.setup?'首次设置后，可在成员页复制班级邀请码。':register?'默认注册为普通学生，无需手机号。':'忘记密码请联系总管理员。'}</p></form>}{day&&!data.setup&&<button onClick={()=>{signup(!register);msg('')}}>{register?'已有账号？返回登录':'没有账号？学生注册'}</button>}{day&&!data.setup&&!register&&<button onClick={()=>{const name=prompt('请输入注册姓名，提交密码找回申请');if(name?.trim())run({action:'recover',name})}}>忘记密码？申请重置</button>}</article>:data.maintenance&&!root?<article>网站维护中，请稍后再来。</article>:data.role==='待审核'?<article>访问已暂停，请联系管理员。</article>:<>
 <nav>{tabs.slice(0,root?6:5).map((t,j)=>{const Icon=icons[j];return <button key={t} disabled={busy} className={j===i?'active':''} onClick={()=>{tab(j);show(false);note('');msg('')}}><Icon size={19}/>{t}</button>})}</nav>
 <div className="chips tools">{[8,6,7,9].map(j=><button key={j} className={i===j?'chosen':''} disabled={busy} onClick={()=>{tab(j);show(false);note('');msg('')}}>{['班级日历','意见信箱','全站搜索','机构简介'][j-6]}</button>)}</div>
 <article><div className="row"><h2>{[day===today()?'今日作业':'作业记录','班级公告','在线咨询','学习资料','七班助手','成员管理','班级日历','意见信箱','全站搜索','机构简介'][i]}</h2><button aria-label="刷新" disabled={busy} onClick={()=>run({},day||today())}><RefreshCw size={17}/></button>
 {data.role&&can&&(i<4||i===6||i===7)&&<button className="primary" disabled={busy} onClick={()=>show(!open)}>{open?'取消':<><Plus size={18}/>{i===0?'上传作业图':i===7?'写意见':i===3?'上传文件':i===2?'提交咨询':'发布'+kind}</>}</button>}</div>
 {!open&&<Coach key={i+'-'+day} data={data} i={i} day={day} run={run} term={term}/>}
 {i===9&&<><h3>高一七班班级事务办公室</h3><p>由本班同学组成，协助汇总作业、发布通知、整理资料并受理咨询。办公室会尽力核实情况、协调转达，涉及班级决策或超出职责的事项请以老师答复为准。</p><p>工作日 06:00–21:30，休息日 07:00–23:30。需答复请使用「咨询」，匿名建议请投递至「意见信箱」。</p></>}
 {i===8&&<input className="wide" type="search" value={term} onChange={e=>search(e.target.value)} placeholder="搜索作业文字、资料、公告、日程"/>}
 {i===6&&<input type="month" aria-label="日程月份" value={month||today().slice(0,7)} onChange={e=>period(e.target.value)}/>}
 {i===7&&<p>仅管理员可见，系统不在意见中记录提交账号。请勿填写身份信息。需要单独回复请使用「咨询」。</p>}
 {i===3&&<><label className="field">按学科查看 <select value={category} onChange={e=>choose(e.target.value)}>{['全部',...subjects].map(s=><option key={s}>{s}</option>)}</select></label>{!can&&<p>课代表和管理员可上传资料。</p>}</>}
 {i===5&&root&&<><Management data={data} run={run} busy={busy}/><p>班级邀请码　<strong>{data.invite}</strong></p><div className="chips"><button onClick={()=>navigator.clipboard.writeText(data.invite).then(()=>alert('已复制')).catch(()=>alert('请长按邀请码复制'))}>复制邀请码</button><button disabled={busy} onClick={()=>confirm('更换后旧码立即失效，已注册账号不受影响。')&&run({action:'rotate'})}>更换邀请码</button></div><p>新成员默认为普通学生。请核实身份后再授权。只有总管理员能调整权限和重置他人密码。</p><details><summary>管理日志 · 最近 30 条</summary>{!data.audit?.length&&<p>暂无记录</p>}{data.audit?.map((a:any)=><p key={a.id}>{new Date(a.at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})}　{a.event.replaceAll('同学','普通学生').replaceAll('待审核','暂停访问')}</p>)}</details><button onClick={()=>show(!open)}>{open?'取消':'+ 新增成员'}</button>{open&&<form onSubmit={form('create')}>{username}{password}<select name="role"><option value="同学">普通学生</option><option>课代表</option></select><button disabled={busy} className="primary">创建账号</button></form>}</>}
 {i===4&&<><p>{data.ai?'查班务只读站内记录。点「问通义」仅发送输入框内的文字给阿里云百炼，可能计费，请勿填写个人信息。':'站内查询 · 直接引用已发布内容，暂未启用大模型。'}</p>
 <div className="chips">{['今日作业','昨天的作业','明天的日程','最新公告','学习资料'].map(question=><button disabled={busy} key={question} onClick={()=>run({action:'ask',question})}>{question}</button>)}</div>
 <form onSubmit={e=>{
 e.preventDefault()
 const question=String(new FormData(e.currentTarget).get('question')||'').trim()
 if(!question)return
 if(data.ai&&(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='cloud'){
   run({action:'cloud',prompt:question})
 }else if(question.length<=400){run({action:'ask',question})}else{msg('站内查询最多 400 字。');return}
 }} style={{display:'block'}}><textarea className="wide" required name="question" maxLength={data.ai?3500:400} placeholder="输入班务问题或学习问题"/><div className="chips"><button disabled={busy}>查班务</button>{data.ai&&<button value="cloud" className="primary" disabled={busy}>{busy?'请稍候…':'问通义'}</button>}</div></form>
 <p>对话仅在当前页面显示，刷新或退出即清空。</p>{chat.length>0&&<button onClick={()=>{say([]);context('')}}>清空对话</button>}<div aria-live="polite">{chat.map(([q,a,links],j)=><div key={j} className="item"><strong>{q}</strong><blockquote>{a}</blockquote>{links?.map((p:any)=><Photos key={p.id} p={p}/>)}</div>)}</div></>}
 {!i&&<input aria-label="作业日期" disabled={busy||open} type="date" value={day} onChange={e=>e.target.value&&run({},e.target.value)}/>}
 {i===2&&<p>仅提问人和管理员可查看。请勿填写敏感个人信息。</p>}
 {open&&(i===3||i===0)&&<form onSubmit={async e=>{
 e.preventDefault()
 const fd=new FormData(e.currentTarget)
 fd.set('kind',kind);fd.set('day',day)
 wait(true);msg('');note('')
 try{
 if(i===0)await readImages(fd,report)
 const r=await fetch('/files',{method:'POST',headers:{'x-class':'7'},body:fd})
 if(!r.ok)throw Error(r.status===400?await r.text():r.status===413?'文件太大，请压缩后再试。':'上传未完成（HTTP '+r.status+'），请核对权限并重试。')
 if(i===3)choose(String(fd.get('subject')))
 await run()
 note(i===3?'资料上传成功。':'图片已发布。')
 }catch(e){msg(e instanceof Error?e.message:'上传失败，请重试。')}finally{wait(false);report('')}
 }}>
 {i===0?<><p>选择 1–6 张清晰作业图，直接上传，发布后可编辑说明。</p>
 <input type="file" required multiple accept="image/*" name="file"/><input name="title" maxLength={60} placeholder="标题（选填，默认每日作业）"/><textarea name="body" maxLength={3000} placeholder="补充说明（选填）"/></>:<><Category value={category==='全部'?'其他':category}/><p>每次一个文件，最大 20 MB。支持 PDF、Word、PPT、Excel、JPG、PNG、TXT、ZIP。</p><input type="file" name="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.txt,.zip"/></>}
 <button className="primary" disabled={busy}>{busy?progress||'上传中…':i===0?'发布作业':'确认上传'}</button></form>}
 {open&&[1,2,6,7].includes(i)&&<form onSubmit={form('add')}>{i===6&&<input name="day" type="date" required defaultValue={today()}/>}<input name="title" required maxLength={60} placeholder={kind+'标题'}/><textarea required name="body" rows={5} maxLength={3000} placeholder={'填写'+kind+'内容'}/><button className="primary" disabled={busy}>确认提交</button></form>}
 {i!==4&&i!==9&&(i!==7||admin)&&!list.length&&!open&&<center><Inbox size={42} strokeWidth={1.3}/><p>{busy?'正在同步…':error?'同步失败':i===8?term?'没有匹配记录':'输入关键词查询班级公示内容':i===5?'暂无其他成员':!i?'当天还没有发布作业':'暂无'+kind}</p></center>}
 {list.map((p:any)=>i===5?<div className="row item" key={p.uid}>{p.name}<details><summary>重置密码</summary><form onSubmit={form('reset',p.uid)}>{password}<button disabled={busy}>确认重置</button></form></details><select disabled={busy} value={p.role} onChange={e=>{const role=e.target.value;if(confirm('确认将 '+p.name+' 调整为'+(role==='待审核'?'暂停访问':role==='同学'?'普通学生':role)+'？'))run({action:'role',uid:p.uid,role})}}>{['待审核','同学','课代表','管理员'].map(v=><option key={v} value={v}>{v==='同学'?'普通学生':v==='待审核'?'暂停访问':v}</option>)}</select></div>:<RecordView data={data} key={p.id+'-'+p.day+'-'+p.subject} p={p} run={run} admin={admin} busy={busy} canWrite={data.role==='课代表'}/>)}
 </article></>}<footer>高一七班班级事务办公室<br/>工作日 06:00–21:30　休息日 07:00–23:30</footer></main></>
}

