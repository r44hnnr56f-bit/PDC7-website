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
export async function readImages(fd:FormData,progress:(s:string)=>void){
 const files=fd.getAll('file') as File[]
 if(files.length>6||files.some(f=>!f.size||f.size>20971520))throw Error('请选择 1–6 张图片，单张不超过 20 MB。')
 fd.delete('file')
 for(const [i,f] of files.entries()){
   progress('处理图片 '+(i+1)+' / '+files.length)
   const blob=await prepare(f).catch(()=>{throw Error('无法读取图片，请改用 JPG、PNG 或截图。')})
   fd.append('file',blob,'photo.jpg')
 }
 progress('上传图片…')
}
