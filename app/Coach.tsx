'use client'
import {Connection} from './Connection'
import {useState} from 'react'
import {Sparkles} from 'lucide-react'
import {subjects,shanghai} from './class'
const live=(p:any)=>[p.title,p.body,p.transcript].filter(Boolean).join('\n')
const matchSubject=(p:any)=>subjects.slice(0,-2).filter(s=>live(p).replace(/\s/g,'').includes(s)||p.subject===s)
function snippets(p:any){
 const lines=live(p).split(/[\n。；]+/).map(s=>s.trim()).filter(s=>s&&!/^第\s*\d+\s*张$/.test(s))
 const notable=lines.filter(s=>/截止|务必|带|交|周|点|日期|\d|不要|取消|地点|集合|考试|完成|注意/.test(s))
 return [...new Set(notable.length?notable:lines)].slice(0,8).join('\n')
}
export function Copy({value}:{value:string}){
 const [label,set]=useState('复制')
 return <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(value);set('已复制')}catch{set('请长按文字复制')}}}>{label}</button>
}
export function CloudPanel({initial,ai}:{initial:string,ai:boolean}){
 const [prompt,edit]=useState(initial.slice(0,3500)),[busy,wait]=useState(false),[answer,set]=useState(''),[err,msg]=useState('')
 if(!ai)return <p className="hint">云端 AI 未开启，当前仅使用站内工具。</p>
 return <details className="cloud"><summary>千问 AI · 自定义提问</summary>
 <p>仅下框文字将发往阿里云百炼。请删除姓名、联系方式及其他个人信息。每次发送占用一次额度。</p>
 <textarea aria-label="发送给千问的内容" rows={6} value={prompt} maxLength={3500} onChange={e=>edit(e.target.value)}/>
 <button type="button" className="primary" disabled={busy||!prompt.trim()} onClick={async()=>{
 wait(true);msg('');set('')
 try{const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','x-class':'7'},body:JSON.stringify({action:'cloud',prompt})})
 const v=await r.json() as any
 if(v.draft)set(v.draft);else msg(v.error||'当前账号不能使用云端助手。')
 }catch{msg('未连接到服务。')}finally{wait(false)}
 }}>{busy?'生成中…':'确认发送给千问'}</button>
 {err&&<p role="alert">{err}</p>}{answer&&<><b>AI 建议 · 请核对后使用</b><blockquote>{answer}</blockquote><Copy value={answer}/></>}</details>
}
export function InlineCoach({p,data}:any){
 if(!['资料','作业','公告','日程'].includes(p.kind))return null
 const tags=matchSubject(p)
 const related=data.posts.filter((r:any)=>r.id!==p.id&&['资料','作业'].includes(r.kind)&&r.kind!==p.kind&&matchSubject(r).some(s=>tags.includes(s))).slice(0,4)
 const instruction:any={'作业':'把以下作业按学科拆成步骤，标出需要核对的题号。','资料':'根据资料名称建议复习方式，不推测文件内容。','公告':'提取通知中要做的事、时间和地点，缺失项写未说明。','日程':'根据这项日程拟一份准备清单，区分原文和建议。'}
 const diff=Math.round((Date.parse(p.day)-Date.parse(shanghai()))/86400000)
 return <details className="guide"><summary>✦ {p.kind==='资料'?'关联作业与复习建议':p.kind==='作业'?'提取任务与配套资料':p.kind==='日程'?'倒计时与准备事项':'提取通知重点'}</summary>
 {p.kind==='日程'&&<b>{diff>0?'还有 '+diff+' 天':diff===0?'今天进行':'已过 '+(-diff)+' 天'}</b>}
 {p.kind==='资料'?<p>先翻看目录，带着一个问题阅读，再合上资料复述三个要点。关联结果按学科和标题匹配，不读取文件正文。</p>:<><p>原文摘录 · 请核对完整内容</p><div className="body">{snippets(p)}</div></>}
 {related.map((r:any)=><div key={r.id}>{r.kind==='资料'?<a href={'/files?id='+r.id} download>{r.subject} · {r.title}</a>:<div className="body">{r.day}　{snippets(r)}</div>}</div>)}
 {data.ai&&<CloudPanel key={live(p)} ai initial={instruction[p.kind]+'\n'+p.day+' '+live(p)}/>}</details>
}
export function Coach({data,i,day,run,term}:any){
 const [minutes,duration]=useState(90),[priority,prefer]=useState('不限'),[idea,write]=useState(''),[query,type]=useState('')
 const posts=data.posts.filter((p:any)=>['作业','公告','资料','日程'].includes(p.kind))
 const work=posts.filter((p:any)=>p.kind==='作业'&&p.day===day)
 const events=posts.filter((p:any)=>p.kind==='日程'&&p.day>=shanghai()).sort((a:any,b:any)=>a.day.localeCompare(b.day))
 const subjectsToday=[...new Set<string>(work.flatMap(matchSubject))]
 const tasks=(subjectsToday.length?subjectsToday:work.map((p:any)=>p.title)).sort((a:string,b:string)=>Number(b===priority)-Number(a===priority))
 const draft='【高一七班 · '+day+' 作业公示】\n'+work.map(live).join('\n\n')+'\n请对照作业图片核对页码与题号。\n高一七班班级事务办公室'
 const page=data.cloudSetup
 const prompts=['整理作业，按优先顺序给出学习计划','根据要点起草一份简明班级通知','帮我理清问题','推荐资料复习顺序','请分步骤帮我理解这个知识点','','生成活动准备清单','','根据这些检索结果帮我归纳','']
 const selected=posts.filter((p:any)=>i===0?p.kind==='作业'&&p.day===day:i===1?p.kind==='公告':i===6?events.includes(p):i===8?term.trim()&&[p.title,p.body,p.day,p.subject,p.transcript,p.author].join(' ').toLowerCase().replace(/\s/g,'').includes(term.toLowerCase().replace(/\s/g,'')):i===3&&p.kind==='资料')
 if(i===5&&page)return <Connection page={page} ai={data.ai} run={run}/>
 if(i===9||i===5)return null
 const local=i===2||i===7
 const template=i===2?'想确认的事项：'+idea+'\n已查看的通知：\n仍不清楚的地方：\n希望得到的帮助：':'建议主题：'+idea+'\n遇到的问题：\n建议的做法：\n预期效果：'
 return <details className="guide" key={i}><summary><Sparkles size={17}/> {['安排学习时间 · 生成群公示','通知重点与起草','整理咨询问题','按学科找资料','学习辅导与复习','管理','近期安排与备考','整理匿名建议','归纳检索结果'][i]}</summary>
 {i===0&&(work.length?<><label className="field">学习时间 <select value={minutes} onChange={e=>duration(+e.target.value)}>{[30,45,60,90,120,150,180].map(m=><option value={m} key={m}>{m} 分钟</option>)}</select></label> <label className="field">优先 <select value={priority} onChange={e=>prefer(e.target.value)}>{['不限',...subjectsToday].map(s=><option key={s}>{s}</option>)}</select></label>
 <p>按识别出的科目分配时间，请对照原图补充遗漏项。</p>
 {tasks.map((t:string,j:number)=>{const total=minutes-5,weight=tasks.length+(tasks.includes(priority)?1:0);const position=(k:number)=>Math.floor(total*(k+(priority===tasks[0]&&k>0?1:0))/weight);return <div key={j}>{j+1}. {t}　{position(j+1)-position(j)} 分钟</div>})}
 <div>最后 5 分钟核对提交要求。</div>
 {data.role!=='同学'&&<details><summary>微信群公示草稿</summary><blockquote>{draft}</blockquote><Copy value={draft}/></details>}</>:<p>当天还没有作业公示。可以切换日期查看。</p>)}
 {local&&<><p>仅在当前页面整理，不传给模型。复制后按需填写，提交前请检查隐私信息。</p><input className="wide" placeholder="简述你想反映的问题" value={idea} onChange={e=>write(e.target.value)}/><blockquote>{template}</blockquote><Copy value={template}/></>}
 {i===1&&<>{selected.slice(0,3).map((p:any)=><p key={p.id}>{p.day} · {snippets(p)}</p>)}{data.role?.includes('管理员')&&<><input className="wide" placeholder="输入通知主题" value={idea} onChange={e=>write(e.target.value)}/><blockquote>关于{idea||'有关事项'}的通知{'\n'}各位同学：{'\n'}时间：　地点：　参加对象：{'\n'}具体要求：{'\n'}高一七班班级事务办公室</blockquote></>}</>}
 {i===6&&(events.length?events.slice(0,5).map((p:any)=><p key={p.id}>{p.day}　{p.title} · {Math.round((Date.parse(p.day)-Date.parse(shanghai()))/86400000)} 天后</p>):<p>暂无即将到来的日程。</p>)}
 {i===3&&<div className="chips">{subjects.map(s=>{const n=selected.filter((p:any)=>p.subject===s).length;return n?<button key={s} onClick={()=>run({action:'ask',question:s+'资料',jump:true})}>{s} · {n} 份</button>:null})}{!selected.length&&'暂无资料'}</div>}
 {i===8&&<p>公示文字匹配 {selected.length} 条。搜索范围不包括咨询、意见和个人对话。</p>}
 {i===4&&<><input className="wide" placeholder="输入一个复习主题" value={query} onChange={e=>type(e.target.value)}/>{query&&<p>试着用自己的话解释「{query}」，举一个例子，再写下一个反例或容易混淆的地方。</p>}</>}
 {!local&&<CloudPanel ai={data.ai} key={[i,day,term,idea,query,minutes,priority].join('/')} initial={prompts[i]+' '+(i===0?minutes+'分钟，优先科目：'+priority:idea||query)+'\n'+selected.slice(0,6).map((p:any)=>p.day+' '+live(p)).join('\n')}/>}
 </details>
}
