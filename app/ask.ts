import {env} from './local'
import {sql} from './auth'
export const today=(offset=0)=>new Date(Date.now()+offset*86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
export const key=()=> (env as any).DASHSCOPE_API_KEY
export async function ask(question:string,uid:string,context?:string){
 const t=question.trim().slice(0,400)
 const explicit=t.match(/(?:(\d{4})[-年/])?(\d{1,2})[-月/](\d{1,2})日?/)
 let date=explicit?[explicit[1]||today().slice(0,4),explicit[2].padStart(2,'0'),explicit[3].padStart(2,'0')].join('-'):today(/昨/.test(t)?-1:/前天/.test(t)?-2:/明天/.test(t)?1:/后天/.test(t)?2:0)
 if(!explicit&&!/今日|今天|今晚|今儿|昨日|昨天|前天|明天|后天/.test(t)&&context&&/^\d{4}-\d\d-\d\d$/.test(context)&&/呢|还有|那|这天/.test(t))date=context
 let kind=/作业|功课|要写|写什么|做什么|要交|哪几页|什么题/.test(t)?'作业':/日程|考试|活动|放假|日历/.test(t)?'日程':/公告|通知|安排|事务/.test(t)?'公告':/资料|文件|课件|下载/.test(t)?'资料':/作业|要写|要做|功课|习题|要交|语文|数学|英语|物理|化学|历史|生物|地理|政治/.test(t)?'作业':''
 if(!kind&&/昨天呢|明天呢|前天呢|今天呢|原图|图片|信息技术|体育|写啥/.test(t))kind='作业'
 if(!kind)return {answer:'可以问我“今天作业是什么”“明天有什么考试”“有哪些英语资料”或“最新公告”。'}
 const dated=kind==='作业'||explicit||/今天|今日|昨|明天|前天|后天/.test(t)
 if(/上周|下周|这周|本周|星期|周[一二三四五六日天]|上个|上月/.test(t))return {answer:'请用具体日期查询，例如 12月29日作业。'}
 const rows=(await sql("SELECT id,title,body,day,subject,transcript,jsonb_array_length(photos) AS count FROM posts WHERE removed=0 AND kind=? AND (?=0 OR day=?) AND (?=0 OR day>=?) ORDER BY day DESC,id DESC",kind,dated?1:0,date,kind==='日程'&&!dated?1:0,today()).all<any>()).results
 if(kind==='日程')rows.reverse()
 const sub=t.match(/语文|数学|英语|物理|化学|历史|生物|地理|政治|信息技术|体育/)?.[0]
 const lines:string[]=[]
 const refs:any[]=[]
 for(const p of rows){
 let text=p.transcript||''
 if(sub&&kind==='作业'&&!p.title.includes(sub)){
 const parts=text.split('\n')
 text=parts.filter((x:string)=>x.replace(/\s/g,'').includes(sub)).join('\n')
 if(!text&&!p.body.includes(sub)){if(p.count)refs.push(p);continue}
 }
 if(sub&&kind==='资料'&&p.subject!==sub&&!p.title.includes(sub))continue
 lines.push((dated?'':p.day+' ')+p.title+(p.body?'\n'+p.body:'')+(p.count?'\n图片识别（请核对原图）\n'+(text||'未识别出相关文字，请查看图片。'):''))
 if(p.count||kind==='资料')refs.push(p)
 if(/最新/.test(t))break
 }
 return {context:kind==='作业'?date:undefined,answer:(dated?date:'')+' · '+kind+'\n'+(lines.join('\n\n')||(rows.length?'未找到匹配文字，请核对原始记录。':'暂无记录。未发布不代表没有安排。')),refs:refs.map(p=>({id:p.id,title:p.title,count:p.count}))}
}
