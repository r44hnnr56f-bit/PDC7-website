async function prepare(file:File){
 const img=new Image()
 const url=URL.createObjectURL(file)
 try{
 img.src=url
 await img.decode()
 const c=document.createElement('canvas'),ratio=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight))
 c.width=Math.round(img.naturalWidth*ratio);c.height=Math.round(img.naturalHeight*ratio)
 const ctx=c.getContext('2d')!
 ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
 ctx.drawImage(img,0,0,c.width,c.height)
 const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(),'image/jpeg',.94))
 c.width=c.height=1
 return blob
 }finally{URL.revokeObjectURL(url)}
}
async function engine(){
 if(!(window as any).Tesseract)await new Promise<void>((resolve,reject)=>{
 const el=document.createElement('script')
 el.src='/ocr/tesseract.min.js';el.onload=()=>resolve();el.onerror=reject;document.head.appendChild(el)
 })
 const path=location.origin+'/ocr/'
 return (window as any).Tesseract.createWorker('chi_sim',1,{workerPath:path+'worker.min.js',corePath:path+'tesseract-core-lstm.wasm.js',langPath:path,gzip:false,workerBlobURL:false,errorHandler:()=>{}})
}
function timed<T>(work:Promise<T>):Promise<T>{
 return new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('timeout')),45000);work.then(ok,no).finally(()=>clearTimeout(timer))})
}
export async function readImages(fd:FormData,progress:(s:string)=>void){
 const files=fd.getAll('file') as File[]
 if(files.length>6||files.some(f=>!f.size||f.size>20971520))throw Error('请选择 1–6 张图片，单张不超过 20 MB。')
 fd.delete('file')
 let w:any
 const lines:string[]=[]
 try{
 progress('准备中文识别…')
 try{w=await timed(engine())}catch{}
 for(const [i,f] of files.entries()){
 progress('正在识别第 '+(i+1)+' / '+files.length+' 张')
 const blob=await prepare(f).catch(()=>{throw Error('无法读取图片，请改用 JPG、PNG 或截图。')})
 fd.append('file',blob,'photo.jpg')
 let text=''
 if(w)try{const result:any=await timed(w.recognize(blob));if(result.data.confidence>=35)text=result.data.text.trim().replace(/([\u4e00-\u9fff]) +(?=[\u4e00-\u9fff])/g,'$1')}catch{w.terminate();w=null}
 lines.push('第 '+(i+1)+' 张\n'+(text||'未读清，请查看图片。'))
 }
 }finally{w?.terminate()}
 fd.set('transcript',lines.join('\n\n'))
 progress('保存图片和文字…')
 return lines.some(s=>s.includes('未读清'))
}
