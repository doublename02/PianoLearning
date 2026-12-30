const key='pianostep.v1', file='pianostep-progress-v1.json'
const device=crypto.randomUUID?.() || Math.random().toString(36).slice(2)
export const progress={version:1,done:{},days:{},cursor:null}
export function dayKey(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function merge(data){
  if(data?.version!==1||!data.done||!data.days) throw Error('存档格式不符，未覆盖云端数据。')
  for(const [id,t] of Object.entries(data.done)){
    if(/^(\d|[12]\d|3[0-5])$/.test(id)&&Number.isSafeInteger(t)&&t>0)
      progress.done[id]=Math.max(t,progress.done[id]||0)
  }
  for(const [date,entries] of Object.entries(data.days)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    const day=progress.days[date]??={}
    for(const [uuid,stats] of Object.entries(entries)){
      if(!/^[a-f0-9-]{32,36}$/.test(uuid)&&!/^0\.[a-z0-9]+$/.test(uuid)) continue
      if(!Array.isArray(stats)||stats.length!==2||!stats.every(x=>Number.isSafeInteger(x)&&x>=0)) continue
      day[uuid]=stats.map((n,i)=>Math.max(n,day[uuid]?.[i]||0))
    }
  }
  const c=data.cursor
  if(c&&Number.isInteger(c.id)&&c.id>=0&&c.id<36&&Number.isSafeInteger(c.t)&&c.t>(progress.cursor?.t||0))
    progress.cursor={id:c.id,t:c.t}
}
export let available=true
try{const raw=localStorage.getItem(key);if(raw) merge(JSON.parse(raw))}
catch{available=false}
export const sync={state:'local',message:'',updated:0}
let token='', gist='', timer, revision=0, running=false, previous=0
function status(state,message=''){
  Object.assign(sync,{state,message})
  window.dispatchEvent(new Event('syncstate'))
}
function store(){
  try{localStorage.setItem(key,JSON.stringify(progress))}
  catch{available=false}
}
export function save(){
  revision++
  store()
  if(token&&!running&&!timer){
    status('pending')
    timer=setTimeout(upload,4000)
  }
}
window.addEventListener('storage',e=>{
  if(e.key===key&&e.newValue){
    try{merge(JSON.parse(e.newValue));window.dispatchEvent(new Event('progressmerged'))}catch{}
  }
})
export function practice(){
  const day=progress.days[dayKey()]??={}
  const stats=day[device]??=[0,0], now=Date.now()
  stats[0]++
  stats[1]+=previous&&now-previous<15000?Math.max(0,now-previous):1000
  previous=now
  save()
}
export function total(dates=Object.keys(progress.days)){
  let notes=0,ms=0
  for(const d of dates) for(const [count,time] of Object.values(progress.days[d]||{})){
    notes+=count; ms+=time
  }
  return {notes,seconds:Math.round(ms/1000)}
}
async function api(path='',body,method='GET'){
  const res=await fetch('https://api.github.com/gists'+path,{
    method,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:body&&JSON.stringify(body)
  })
  if(!res.ok) throw Error(({401:'令牌无效或已过期。',403:'请检查 Gist 读写权限或稍后重试。',404:'找不到存档，请断开后重新连接。'})[res.status]||'GitHub 请求失败（'+res.status+'）。')
  return res.json()
}
async function findGist(){
  for(let page=1;;page++){
    const list=await api('?per_page=100&page='+page)
    const hit=list.find(g=>!g.public&&Object.hasOwn(g.files,file))
    if(hit){
      if(!/^[a-f0-9]+$/.test(hit.id)) throw Error('存档编号异常。')
      return hit.id
    }
    if(list.length<100) return ''
  }
}
export function disconnect(){
  if(running) return
  clearTimeout(timer)
  timer=null
  token=gist=''
  status('local')
}
export async function upload(input){
  if(running) return
  if(typeof input==='string'){token=input.trim();gist=''}
  if(!token)return
  running=true
  clearTimeout(timer);timer=null
  status('busy')
  let sent
  try{
    if(!gist) gist=await findGist()
    let old
    if(gist){
      const remote=await api('/'+gist)
      const item=remote.files[file]
      if(remote.public||!item||item.truncated) throw Error('云端存档已公开、缺失或过大，已暂停同步。')
      old=item.content
      merge(JSON.parse(old))
      store()
      window.dispatchEvent(new Event('progressmerged'))
    }
    sent=revision
    const content=JSON.stringify(progress)
    const files={[file]:{content}}
    if(!gist) gist=(await api('',{description:'琴阶 PianoStep 学习进度',public:false,files},'POST')).id
    else if(old!==content) await api('/'+gist,{files},'PATCH')
    sync.updated=Date.now()
    running=false
    status('ok')
    if(sent!==revision) save()
  }catch(error){
    running=false
    if(!gist)token=''
    status('error',error instanceof TypeError?'连接失败，请检查网络。':error instanceof SyntaxError?'无法读取云端存档。':error.message)
  }
}
export const connected=()=>!!token
window.addEventListener('online',()=>upload())
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&timer)upload()
  else if(!document.hidden&&token&&Date.now()-sync.updated>60000)upload()
})
