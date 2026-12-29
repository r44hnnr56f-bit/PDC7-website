'use client'
import {useState} from 'react'
export function Connection({page,ai,run}:any){
 const [model,pick]=useState(page.model||'qwen3.8-flash'),[action,choose]=useState(''),[busy,wait]=useState(false),[message,status]=useState(''),[left,count]=useState(page.remaining)
 const selected=ai?page.model:model
 function start(a:string){choose(a);status('')}
 async function confirmAction(){
 if(busy)return
 wait(true)
 const test=action==='testAI'
 choose('')
 status(test?'正在连接 '+selected+'，最长约 40 秒…':'正在保存设置…')
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),40000)
 try{
 const r=await fetch('/api',{method:'POST',headers:{'x-class':'7','Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({action,model:selected,enabled:!ai})})
 const v:any=await r.json().catch(()=>null)
 if(typeof v?.remaining==='number')count(v.remaining)
 if(!r.ok||v?.error){status(v?.error||'请求失败（HTTP '+r.status+'），请刷新页面后重试。');return}
 if(test){status(v?.notice||'没有收到测试结果，请重新登录总管理员账号。');return}
 if(!v?.done){status('设置未确认，请刷新页面查看。');return}
 status(ai?'云端 AI 已关闭。':'云端 AI 已开启。')
 await run()
 }catch{status(ctrl.signal.aborted?'请求超时，未确认结果。请先查看百炼用量，避免重复调用。':'网络连接失败，请检查网络后刷新页面。')}
 finally{clearTimeout(timer);wait(false)}
 }
 return <details className="guide"><summary>千问管理 · {ai?'已开启':page.ready?'已配置，未开启':'未配置密钥'}</summary>
 <label className="field">模型 <select value={selected} disabled={ai||busy} onChange={e=>{pick(e.target.value);start('')}}><option value="qwen3.8-flash">Qwen3.8-Flash</option><option value="qwen3.7-flash">Qwen3.7-Flash</option></select></label>
 {ai&&<p>关闭云端后可更换模型。</p>}
 {page.ready?<><div className="chips"><button type="button" disabled={busy||!!action} onClick={()=>start('testAI')}>测试连接</button>
 <button type="button" disabled={busy||!!action} onClick={()=>start('switchAI')}>{ai?'关闭云端 AI':'开启云端 AI'}</button></div>
 {action&&<div className="question"><strong>{action==='testAI'?'测试 '+selected:ai?'确认关闭云端 AI？':'确认开启 '+selected+'？'}</strong>
 <p>{action==='testAI'?'只发送一句固定问候，不含班级数据，不会改变全班开关。占用一次调用，可能产生费用。请先确认已更换泄露的密钥，并检查免费额度用完即停。':ai?'站内查询仍可使用。':'全班手动调用模型可能产生费用，请先检查模型权限和费用设置。'}</p>
 <div className="row"><button type="button" onClick={()=>start('')}>取消</button><button type="button" className="primary" onClick={confirmAction}>{action==='testAI'?'确认测试':ai?'确认关闭':'确认开启'}</button></div></div>}
 <div role="status" aria-live="polite">{message&&<div className="question">{message}</div>}</div></>:<p>请在服务器中配置 DASHSCOPE_API_KEY 后重启服务。</p>}
 <p>全班本月剩余 {left} 次。每日学生 10 次、课代表 20 次、管理员 30 次。失败请求也可能计次。次数限制不能保证账单金额。</p><History count={count}/></details>
}

function History({count}:{count:(n:number)=>void}){
 const [items,set]=useState<any[]>([]),[more,next]=useState(false),[busy,wait]=useState(false),[message,msg]=useState('')
 async function load(append=false){
 if(busy)return
 wait(true);msg('')
 try{
 const r=await fetch('/api',{method:'POST',headers:{'x-class':'7','Content-Type':'application/json'},body:JSON.stringify({action:'history',before:append?items.at(-1)?.id:undefined})})
 const v:any=await r.json()
 if(!r.ok||!Array.isArray(v.items))throw Error()
 set(append?[...items,...v.items]:v.items);next(v.more);count(v.left)
 if(!v.items.length&&!append)msg('还没有新记录。升级前仅保留次数统计。')
 }catch{msg('无法读取，请确认总管理员登录状态后重试。')}finally{wait(false)}
 }
 return <><details onToggle={e=>{if(e.currentTarget.open)load()}}><summary>云端调用记录 · 仅总管理员可见</summary>
 <p>按北京时间显示，自功能上线后开始记录。仅统计本站发往千问的请求，不保存提问或回答。未返回的用量显示为「—」。</p>
 <button type="button" disabled={busy} onClick={()=>load()}>{busy?'读取中…':'刷新记录'}</button>
 <div role="status">{message}</div>
 {items.map(r=><div className="question" key={r.id}><strong>{r.kind} · {r.status}</strong><div>{new Date(r.at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}</div><div>{r.model}</div><small>输入 {r.input??'—'}　输出 {r.output??'—'} Token</small></div>)}
 {more&&<button disabled={busy} type="button" onClick={()=>load(true)}>查看更多</button>}
 </details>
 <details><summary>阿里云用量与充值</summary><p>下方入口需要登录阿里云。本站次数与免费 Token、人民币余额分别计算。</p>
 {Object.entries({'剩余免费额度':'https://bailian.console.aliyun.com/cn-beijing/costing-balance/free-quota','模型用量':'https://bailian.console.aliyun.com/cn-beijing/costing-balance/usage-statistics','资金账户与可用额度':'https://billing-cost.console.aliyun.com/fortune/billing-account','阿里云充值':'https://billing-cost.console.aliyun.com/fortune/fund-management/recharge'}).map(([name,url])=><p key={name}><a href={url} target="_blank" rel="noreferrer">{name} ↗</a></p>)}</details></>
}
