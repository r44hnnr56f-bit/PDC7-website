'use client'
import {useState,useEffect,useRef} from 'react'
import {RefreshCw} from 'lucide-react'
import seed from './forecast-seed.json'
import {describe,dayKey,load,valid,endpoint} from './forecast'
const stored='pdc7-pujiang-weather-v2'
const initial={daily:seed.daily,at:Date.parse('2026-12-29T19:44:00+08:00')}
export function Weather(){
 const [data,set]=useState(initial),[busy,wait]=useState(false),[failed,fail]=useState(false),[now,tick]=useState(Date.now)
 const running=useRef(false)
 async function update(){
 if(running.current)return
 running.current=true;wait(true);tick(Date.now())
 try{
 let next
 try{
 const r=await fetch('/weather',{signal:AbortSignal.timeout(13000)})
 next=await r.json() as typeof initial
 if(!r.ok||!valid(next.daily)||!Number.isFinite(next.at)||Date.now()-next.at>3600000)throw Error()
 }catch{next=await load(endpoint)}
 set(next);fail(false)
 try{localStorage.setItem(stored,JSON.stringify(next))}catch{}
 }catch{fail(true)}finally{wait(false);running.current=false;tick(Date.now())}
 }
 useEffect(()=>{
 try{const saved=JSON.parse(localStorage.getItem(stored)||'null');if(saved?.at>initial.at&&valid(saved.daily))set(saved)}catch{}
 update()
 const id=setInterval(()=>{if(!document.hidden)update()},1800000)
 const resume=()=>{if(!document.hidden)update()}
 document.addEventListener('visibilitychange',resume)
 return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',resume)}
 },[])
 const dt=new Date(data.at+28800000).toISOString()
 return <aside className="forecast" aria-label="浦江镇天气预报"><div className="location">上海 · 闵行浦江镇<button type="button" aria-label="刷新天气" disabled={busy} onClick={update}><RefreshCw size={15}/>{busy?'更新中':'刷新'}</button></div>
 {[0,1].map(n=>{
 const d=data.daily,i=d.time.indexOf(dayKey(now+n*86400000))
 return <div className="temperature" key={n}><span>{n?'明日':'今日'}</span>{i<0?<span>{busy?'正在查询':'暂无有效预报'}</span>:<><b>{describe(d.weather_code[i])}</b><strong>{Math.round(d.temperature_2m_min[i])} ～ {Math.round(d.temperature_2m_max[i])}°C</strong></>}</div>
 })}
 <div className="source">{failed||now-data.at>3600000?'缓存':'更新'} {dt.slice(5,10)} {dt.slice(11,16)}　<a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></div></aside>
}
