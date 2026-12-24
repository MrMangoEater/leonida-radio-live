const $=id=>document.getElementById(id), dialog=document.querySelector('dialog')
const stations=await new Promise(resolve=>{
 async function connect(){
  try{
   const pages=location.hostname.endsWith('.github.io')
   const base=new URL(pages?'../':'./',import.meta.url)
   const r=await fetch(new URL('library.json',base),{cache:'no-cache'})
   if(!r.ok)throw Error(r.status===503?'Private GitHub access needs setup.':'Could not load the library.')
   const data=await r.json()
   if(pages){
    const localPath=path=>{
     const u=new URL(path,base)
     if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname+'media/'))throw Error('Invalid library path.')
     return u.href
    }
    if(data.cue)data.cue=localPath(data.cue)
    data.stations=data.stations.filter(s=>s.tracks?.length).map(s=>({...s,named:true,id:s.id||s.name,logo:s.logo?localPath(s.logo):null,tracks:s.tracks.map(t=>({...t,file:localPath(t.file),title:t.title||t.kind||t.file.split('/').pop(),artist:t.artist||'',break:['Advert','DJ banter','Station ident'].includes(t.kind)}))}))
   }
   if($('pack')?.disabled)return
   if(!data.stations.length){
    if($('hint'))$('hint').textContent='Your library stays on this device. Keep this tab open during import.'
    if($('cloud'))$('cloud').style.display='none'
    return
   }
   if(!$('welcome')||$('pack')?.disabled)return
   if(data.cue)window.cue=data.cue
   $('welcome').remove();resolve(data.stations)
  }catch(e){if($('hint'))$('hint').textContent=e.message+' You can still play files from this device.'}
 }
 $('cloud').onclick=connect
 if($('pack')){
  import('./device.js').then(m=>m.setup(resolve,connect)).catch(()=>connect())
 }else connect()
 function build(e){
  const library=new Map()
  for(const f of e.target.files){
   const parts=(f.webkitRelativePath||f.name).split('/')
   if(f.name.toLowerCase()==='tune.wav'&&parts.length<3){window.cue=URL.createObjectURL(f);continue}
   if(!/\.(mp3|wav|opus|flac|m4a|ogg|webm|jpg|png|webp|jpeg)$/i.test(f.name))continue
   const name=parts.length>2?parts[1]:parts.length===2?parts[0]:'My music'
   if(!library.has(name))library.set(name,{name,id:name,named:true,tracks:[]})
   const st=library.get(name)
   if(/\.(jpg|png|webp|jpeg)$/i.test(f.name)){st.logo=URL.createObjectURL(f);continue}
   const kind=({ads:'Advert',dj:'DJ banter',idents:'Station ident'})[parts.at(-2)?.toLowerCase()]||'Song'
   const title=f.name.replace(/\.[^.]+$/,'').split(' - ')
   st.tracks.push({title:title.pop(),artist:title.join(' - '),file:URL.createObjectURL(f),kind,break:kind!=='Song'})
  }
  const result=[...library.values()].filter(s=>s.tracks.length)
  if(!result.length){$('hint').textContent='No playable tracks found. Choose audio files.';return}
  $('welcome').remove();resolve(result)
 }
 $('pick').onchange=$('tracks').onchange=build
})
if(stations.length){
const click=new Audio()
if(window.cue)click.src=window.cue
const badge=$('badge')
const warm=new Audio()
warm.preload='metadata'
let visited=new Map()
const audio=new Audio(), store=localStorage, nav=document.querySelector('nav')
audio.preload='none'
let station,order=[],cursor=0,radio=true,shuffle=false,serial=0
const color=s=>'hsl('+((stations.indexOf(s)*137+328)%360)+' 100% 69%)'
const clock=t=>isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00'
function button(parent,label,action,sub){
 const b=document.createElement('button')
 b.textContent=label
 b.onclick=action
 if(sub){const small=document.createElement('small');small.textContent=sub;b.append(small)}
 parent.append(b)
 return b
}
const presets=stations.filter(s=>s.named)
for(const s of presets){
 const b=button(nav,'',()=>tune(s))
 b.title=s.name;b.setAttribute('aria-label',s.name)
}
function permute(arr){
 for(let i=arr.length-1;i>0;i--){
  let j=Math.floor(Math.random()*(i+1))
  ;[arr[i],arr[j]]=[arr[j],arr[i]]
 }
 return arr
}
function sequence(keep){
 let songs=station.tracks.filter(t=>!t.break), breaks=station.tracks.filter(t=>t.break)
 $('mode').disabled=!songs.length||!breaks.length
 $('mode').textContent=radio&&!$('mode').disabled?'Radio':'Playlist'
 if(!songs.length)songs=breaks
 const useRadio=radio&&!$('mode').disabled
 if(shuffle||useRadio)permute(songs)
 order=[]
 const pool=kind=>permute(breaks.filter(t=>t.kind===kind))
 const ids=pool('Station ident'),dj=pool('DJ banter'),ads=pool('Advert')
 const add=pool=>{if(pool.length){let t=pool.shift();order.push(t);pool.push(t)}}
 if(useRadio&&ids.length)add(ids)
 songs.forEach((t,i)=>{
  order.push(t)
  if(!useRadio)return
  if(i%4===3){add(ads);add(ids)}
  else if(i%2===0)add(dj)
  else if(!dj.length)add(ids)
  if(!station.named&&i%2===1)add(breaks)
 })
 if(keep&&order.includes(keep))order=order.slice(order.indexOf(keep)).concat(order.slice(0,order.indexOf(keep)))
 cursor=Math.max(0,order.indexOf(keep))
 if(!keep||order[cursor]!==keep)load(cursor,!audio.paused)
}
function state(label){
 $('status').textContent=label
 $('play').textContent=audio.paused?'▶':'Ⅱ'
 $('play').setAttribute('aria-label',audio.paused?'Play':'Pause')
}
async function start(){
 const id=serial
 state('Tuning…')
 try{await audio.play()}catch(e){if(id===serial&&e.name!=='AbortError')state('Playback failed')}
}
function load(index,run){
 serial++
 audio.pause()
 cursor=(index+order.length)%order.length
 const track=order[cursor]
 $('song').textContent=track?.title||'Audio unavailable'
 $('artist').textContent=track?.artist|| (track?station.name:'No linked streams')
 $('time').textContent='0:00';$('end').textContent=clock(track?.seconds);$('seek').value=0
 for(const key of ['play','next','prev','seek','queue','mix'])$(key).disabled=!track
 if(!track){audio.removeAttribute('src');audio.load();state('Offline');return}
 audio.src=track.file
 state('Ready')
 if(run)start()
}
function tune(s,run=!audio.paused){
 if(station&&station!==s&&run){
  click.volume=audio.volume*.65;click.muted=audio.muted;click.currentTime=0
  if(click.src)click.play().catch(()=>{})
  if(order.length)visited.set(station.id,{order,cursor,at:audio.currentTime,when:Date.now(),radio,shuffle})
 }
 badge.hidden=!s.logo;document.body.classList.toggle('vinyl',!s.logo)
 if(s.logo){badge.src=s.logo;badge.alt=s.name}
 station=s;store.station=s.id
 $('name').textContent=s.name
 document.documentElement.style.setProperty('--hot',color(s))
 $('art').style.filter='hue-rotate('+((stations.indexOf(s)-4)*3%48)+'deg)'
 if(run&&!matchMedia('(prefers-reduced-motion:reduce)').matches)$('art').animate([{opacity:.35,transform:'scale(1.04)'},{opacity:1,transform:'none'}],420)
 ;[...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',presets[i]===s))
 const saved=visited.get(s.id)
 if(saved?.order.every(t=>t.seconds)&&radio&&saved?.radio&&saved.shuffle===shuffle&&saved.at>0){
  order=saved.order
  let idx=saved.cursor,at=saved.at+(Date.now()-saved.when)/1000
  at%=order.reduce((sum,t)=>sum+t.seconds,0)
  while(at>=order[idx].seconds){at-=order[idx].seconds;idx=(idx+1)%order.length}
  $('mode').disabled=!s.tracks.some(t=>t.break)||!s.tracks.some(t=>!t.break)
  $('mode').textContent=$('mode').disabled?'Playlist':'Radio'
  load(idx,run);audio.currentTime=at
 }else sequence(null)
 if(run&&audio.paused&&order.length)start()
}
function show(grid){
 const list=$('list')
 list.replaceChildren();list.className=grid?'grid':''
 document.querySelector('h2').textContent=grid?'Stations':station.name
 ;(grid?stations:order).forEach((item,i)=>{
 const b=button(list,grid?item.name:item.title,()=>{
 dialog.close()
 if(grid)tune(item,true)
 else load(i,true)
 },grid?(item.tracks.length?item.tracks.length+' local clips':'Unavailable'):item.artist)
 if(grid&&item.logo){
  const img=document.createElement('img')
  img.src=item.logo;img.alt='';b.prepend(img)
 }
 if(grid)b.style.setProperty('--c',color(item))
 b.setAttribute('aria-pressed',grid?station===item:i===cursor)
 })
 dialog.showModal();dialog.scrollTop=0
}
$('queue').onclick=()=>show(false)
$('tuner').onclick=$('name').onclick=()=>show(true)
$('close').onclick=()=>dialog.close()
$('play').onclick=()=>audio.paused?start():audio.pause()
$('next').onclick=audio.onended=()=>load(cursor+1,true)
$('prev').onclick=()=>load(cursor-1,true)
$('forward').onclick=()=>tune(presets[(presets.indexOf(station)+1)%presets.length],true)
$('back').onclick=()=>tune(presets[(Math.max(0,presets.indexOf(station))+presets.length-1)%presets.length],true)
$('vol').value=audio.volume=Number(store.volume??.65)
$('vol').oninput=()=>{store.volume=audio.volume=Number($('vol').value);audio.muted=false;$('mute').textContent='Vol'}
$('mute').onclick=()=>{audio.muted=!audio.muted;$('mute').textContent=audio.muted?'Off':'Vol'}
$('seek').oninput=()=>{if(audio.duration)audio.currentTime=audio.duration*$('seek').value/1000}
audio.ontimeupdate=()=>{if(audio.duration){$('seek').value=1000*audio.currentTime/audio.duration;$('time').textContent=clock(audio.currentTime);$('end').textContent=clock(audio.duration)}}
audio.onloadedmetadata=()=>{if(!audio.paused)state('On air')}
audio.onplaying=()=>{
 state('On air')
 const next=order[(cursor+1)%order.length]
 if(next&&order.length>1)warm.src=next.file
}
audio.onpause=()=>{if(audio.paused&&!audio.ended&&audio.currentTime&&!audio.error)state('Paused')}
audio.onwaiting=()=>state('Tuning…')
audio.onerror=()=>{if(audio.hasAttribute('src'))state('Playback failed')}
$('mix').onclick=()=>{shuffle=!shuffle;$('mix').setAttribute('aria-pressed',shuffle);sequence(order[cursor])}
$('mode').onclick=()=>{radio=!radio;sequence(order[cursor])}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onkeydown=e=>{
 if(dialog.open||e.target.tagName==='INPUT'||e.ctrlKey||e.altKey||e.metaKey)return
 if(e.key===' '&&e.target.tagName==='BUTTON')return
 const key=({' ':'play',ArrowLeft:'prev',ArrowRight:'next',ArrowUp:'forward',ArrowDown:'back',f:'full',s:'tuner',m:'mute'})[e.key]
 if(key){e.preventDefault();$(key).click()}
}
tune(stations.find(s=>s.id===store.station)||stations.find(s=>s.name==='Flash FM')||stations[0],false)


}
