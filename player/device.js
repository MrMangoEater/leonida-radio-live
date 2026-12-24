// Only data files selected on this device are imported. No network writes.
const $=id=>document.getElementById(id)
const fileName='leonida-v1.radio'
async function inspect(file){
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer())
 if(bytes.length!==12||new TextDecoder().decode(bytes.slice(0,8))!=='LEONIDA1')throw Error('Select the Leonida.radio file.')
 const start=12+new DataView(bytes.buffer).getUint32(8,true)
 if(start>4*1024*1024)throw Error('Invalid library header.')
 const {index,stations}=JSON.parse(await file.slice(12,start).text())
 if(stations.length!==24)throw Error('This library needs all 24 stations.')
 function entry(k,type){
  const a=index[k]
  if(!Array.isArray(a)||a[2]!==type||!Number.isSafeInteger(a[0])||!Number.isSafeInteger(a[1])||a[0]<0||a[1]<1||start+a[0]+a[1]>file.size)throw Error('Incomplete library. Check the file transfer.')
  return a
 }
 entry('background','image/png');entry('cue','audio/wav')
 for(const s of stations){
  entry(s.logo,'image/png')
  if(!s.tracks?.length)throw Error('Station has no audio.')
  for(const t of s.tracks)entry(t.file,'audio/ogg')
 }
 return {start,index,stations}
}
async function openPack(file,resolve){
 const {index,start,stations}=await inspect(file)
 if(!$('welcome'))return
 const urls=new Map()
 function url(k){
  if(!urls.has(k)){
   const [offset,size,type]=index[k]
   urls.set(k,URL.createObjectURL(file.slice(start+offset,start+offset+size,type)))
  }
  return urls.get(k)
 }
 for(const s of stations){
  s.logo=url(s.logo)
  for(const t of s.tracks){
   const key=t.file
   Object.defineProperty(t,'file',{get:()=>url(key)})
  }
 }
 window.cue=url('cue')
 $('art').style.backgroundImage='linear-gradient(#17092099,transparent 20%,transparent 52%,#120820 93%),url('+url('background')+')'
 $('welcome').remove()
 resolve(stations)
}
export async function setup(resolve,connect){
 const hint=$('hint')
 const input=$('pack')
 let busy=false
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file||busy)return
  busy=true
  const controls=document.querySelectorAll('#welcome input,#welcome button')
  controls.forEach(c=>c.disabled=true)
  try{
   await inspect(file)
   let saved=file
   try{
    const root=await navigator.storage.getDirectory()
    const handle=await root.getFileHandle(fileName,{create:true})
    const writer=await handle.createWritable()
    try{
     for(let at=0;at<file.size;at+=8388608){
      hint.textContent='Saving on this device · '+Math.floor(100*at/file.size)+'% · Keep this page open'
      await writer.write(await file.slice(at,at+8388608).arrayBuffer())
     }
     await writer.close()
    }catch(err){await writer.abort().catch(()=>{});throw err}
    saved=await handle.getFile()
    navigator.storage.persist?.().catch(()=>{})
   }catch{
    alert('Playing from the selected file for this visit. Your browser could not save a copy. Check available storage and use a regular browsing tab.')
   }
   await openPack(saved,resolve)
  }catch(e){hint.textContent=e.message;input.value=''}
  finally{busy=false;controls.forEach(c=>c.disabled=false)}
 }
 try{
  const root=await navigator.storage.getDirectory()
  const handle=await root.getFileHandle(fileName)
  if(!busy)await openPack(await handle.getFile(),resolve)
 }catch{}
 if(!busy&&$('welcome'))connect()
}