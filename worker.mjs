const root='https://api.github.com/repos/MrMangoEater/leonida-radio-live/contents/'
const formats={mp3:'audio/mpeg',m4a:'audio/mp4',ogg:'audio/ogg',opus:'audio/ogg',wav:'audio/wav',flac:'audio/flac',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'}
function media(path){
 if(typeof path!=='string'||!path.startsWith('media/')||path.split('/').some(x=>!x||x==='.'||x==='..'||x.includes('\\')))throw Error('Invalid media path')
 const type=formats[path.split('.').pop().toLowerCase()]
 if(!type)throw Error('Unsupported format')
 return {path:path.split('/').map(encodeURIComponent).join('/'),type}
}
function library(data){
 if(data.version!==1||!Array.isArray(data.stations))throw Error('Invalid manifest')
 const url=p=>'/'+media(p).path
 return {cue:data.cue?url(data.cue):null,stations:data.stations.filter(s=>s.name&&s.tracks?.length).map(s=>({
  name:s.name,id:s.id||s.name,named:true,logo:s.logo?url(s.logo):null,
  tracks:s.tracks.map(t=>({title:t.title||t.kind||t.file.split('/').pop(),artist:t.artist||'',kind:t.kind||'Song',file:url(t.file),seconds:Number(t.seconds)||0,break:['Station ident','Advert','DJ banter'].includes(t.kind)}))
 }))}
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname
 if(req.method!=='GET')return new Response(null,{status:405})
 if(Object.hasOwn(pages,path))return new Response(pages[path][0],{headers:{'Content-Type':pages[path][1]+';charset=utf-8'}})
 const catalog=path==='/library.json'
 if(!catalog&&!path.startsWith('/media/'))return new Response(null,{status:404})
 if(!env.RADIO_GITHUB_READ)return Response.json({error:'Repository access needs setup.'},{status:503})
 try{
  const item=catalog?{path:'library.json'}:media(decodeURIComponent(path.slice(1)))
  const headers={Authorization:'Bearer '+env.RADIO_GITHUB_READ,Accept:'application/vnd.github.raw+json','User-Agent':'LeonidaRadio'}
  const range=req.headers.get('Range')
  if(!catalog&&range&&/^bytes=\d+-\d*$/.test(range))headers.Range=range
  const upstream=await fetch(root+item.path+'?ref=main',{headers,redirect:'error'})
  if(!upstream.ok)return new Response(null,{status:upstream.status})
  if(catalog)return Response.json(library(await upstream.json()),{headers:{'Cache-Control':'private,no-store'}})
  const out=new Headers({'Content-Type':item.type,'Cache-Control':'private,max-age=600','X-Content-Type-Options':'nosniff'})
  for(const k of ['Content-Range','Accept-Ranges','Content-Length'])if(upstream.headers.has(k))out.set(k,upstream.headers.get(k))
  return new Response(upstream.body,{headers:out,status:upstream.status})
 }catch{return new Response(null,{status:502})}
}}
