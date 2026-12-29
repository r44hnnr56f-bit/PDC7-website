export const endpoint='https://api.open-meteo.com/v1/forecast?latitude=31.08&longitude=121.51&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FShanghai&forecast_days=7'
export const dayKey=(ms=Date.now())=>new Date(ms+28800000).toISOString().slice(0,10)
export function valid(d:any,day=dayKey()){
 return Array.isArray(d?.time)&&[day,dayKey(Date.parse(day+'T04:00:00Z')+86400000)].every(date=>{
 const i=d.time.indexOf(date)
 return i>=0&&[d.weather_code?.[i],d.temperature_2m_min?.[i],d.temperature_2m_max?.[i]].every(Number.isFinite)
 })
}
export function describe(c:number){
 return c===0?'晴':c===1?'晴间多云':c===2?'多云':c===3?'阴':c<=48?'雾':c>=95?'雷雨':c>=85||c>=71&&c<=77?'雪':c>=80?'阵雨':c<60?'小雨':'有雨'
}
export async function load(url:string){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000)
 try{
 const res=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'})
 if(!res.ok)throw Error('weather '+res.status)
 const daily=(await res.json() as any).daily
 if(!valid(daily))throw Error('missing forecast')
 return {daily,at:Date.now()}
 }finally{clearTimeout(timer)}
}
