import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {POST} from './app/api/route'
import * as files from './app/files/route'
import * as weather from './app/weather/route'
const mime={js:'text/javascript',css:'text/css',html:'text/html',traineddata:'application/octet-stream'}
createServer(async(req,res)=>{
 try{
 const url=new URL(req.url!,'https://localhost')
 const p=url.pathname,method=req.method
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cache-Control','no-store')
 if(!['/api','/weather','/files'].includes(p)){
 const path=p==='/'?'/index.html':p
 if(!/^\/(index\.html|main\.(js|css)|ocr\/[a-zA-Z0-9_.-]+\.(js|traineddata))$/.test(path)){res.writeHead(404);return res.end()}
 const content=await readFile('web'+path)
 res.writeHead(200,{'Content-Type':mime[path.split('.').pop()!],'Cache-Control':path.startsWith('/ocr/')?'private,max-age=604800':'no-cache'})
 return res.end(content)
 }
 const handler=method==='GET'?(p==='/files'?files.GET:p==='/weather'?weather.GET:null):method==='POST'?(p==='/api'?POST:p==='/files'?files.POST:null):null
 if(!handler){res.writeHead(405);return res.end()}
 const chunks=[];let n=0
 for await(const chunk of req){n+=chunk.length;if(n>(p==='/files'?33*1024*1024:200000)){res.writeHead(413);return res.end()}chunks.push(chunk)}
 const headers=new Headers()
 for(const key of ['content-type','cookie','x-class'])if(req.headers[key])headers.set(key,String(req.headers[key]))
 const response=await handler(new Request(url,{method,headers,body:n?Buffer.concat(chunks):undefined}))
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))
 }catch(e:any){console.error("Request failed",req.method,req.url?.split("?")[0],e.code||e.name);res.writeHead(500,{'Content-Type':'application/json'});res.end('{"error":"服务暂不可用"}')}
}).listen(Number(process.env.PORT||8080),'0.0.0.0')

