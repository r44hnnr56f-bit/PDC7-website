import {endpoint,load,valid} from '../forecast'
let last:Awaited<ReturnType<typeof load>>|undefined
export async function GET(){
 if(!last||!valid(last.daily)||Date.now()-last.at>1800000){
 try{last=await load(endpoint)}
 catch(e){console.warn('Weather unavailable',String(e))}
 }
 return last&&valid(last.daily)?Response.json(last,{headers:{'Cache-Control':'private,max-age=300'}}):Response.json({error:'暂时无法更新预报'},{status:503,headers:{'Cache-Control':'no-store'}})
}
