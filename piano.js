import {nameOf} from './courses.js'
import {play,prepare,setVolume} from './audio.js'
import {practice} from './progress.js'
export const $=s=>document.querySelector(s)
export const icon=(id,size=20)=>`<svg class="ico" width="${size}" height="${size}" aria-hidden="true"><use href="icons.svg#${id}"/></svg>`
const metroIcon='<svg class="ico" width="19" height="19" viewBox="0 0 24 24"><path d="M15 6l-1-3h-4L4 21h16l-3-9M6 16h12M12 16l8-13M15 6l4 2"/></svg>'
const root=$('#instrument'), bindings='ZSXDCVGBHNJMQ2W3ER5T6Y7UI'.split('')
const prefs={names:true,labels:true,volume:72,sustain:false,hints:true,bpm:76,meter:4}
try{Object.assign(prefs,JSON.parse(localStorage.getItem('pianostep.prefs')))}catch{}
setVolume(prefs.volume/100)
let shift=0, timer, beat=0, target=[], onPlay, locked=false, demoTimer
const held=new Map(), ringing=[], mapping=new Map()
const savePrefs=()=>{try{localStorage.setItem('pianostep.prefs',JSON.stringify(prefs))}catch{}}
const key=n=>root.querySelector('[data-note="'+n+'"]')
export const toggle=(id,label)=>`<button class="toggle" data-pref="${id}" role="switch" aria-checked="${prefs[id]}">${label}<i></i></button>`
function showLabels(){
  root.classList.toggle('no-labels',!prefs.labels)
  root.classList.toggle('no-names',!prefs.names)
  document.querySelectorAll('[data-pref]').forEach(el=>el.setAttribute('aria-checked',prefs[el.dataset.pref]))
  root.querySelectorAll('.hint').forEach(el=>el.classList.remove('hint'))
  if(prefs.hints) target.forEach(n=>key(n)?.classList.add('hint'))
}
document.addEventListener('click',e=>{
  const id=e.target.closest('[data-pref]')?.dataset.pref
  if(!id)return
  prefs[id]=!prefs[id]
  if(id==='sustain') silence()
  savePrefs()
  showLabels()
})
function draw(){
  silence()
  mapping.clear()
  const low=shift===-3?21:48+shift*12, high=shift===-3?45:low+24
  let count=0, html=''
  for(let n=low;n<=high;n++){
    const name=nameOf(n),black=name.includes('♯'),shortcut=bindings[n-low]
    mapping.set(shortcut,n)
    html+=`<button type="button" aria-label="${name}" title="${name}" data-note="${n}" class="key ${black?'black':'white'} ${n===60?'middle':''}" style="--i:${count}">
    <span class="notename">${name}</span><kbd>${shortcut}</kbd></button>`
    if(!black)count++
  }
  $('#keys').style.setProperty('--count',count)
  $('#keys').innerHTML=html
  $('#octave').textContent=shift===-3?'最低音':(shift>0?'+':'')+shift
  $('#lower').disabled=shift===-3
  $('#raise').disabled=shift===3
  showLabels()
  prepare(low,high)
}
export function hint(notes=[]){
  target=notes
  showLabels()
  if(notes.length&&root.clientWidth) {
    const el=key(notes[0]),frame=$('#keyboard')
    const x=el.offsetLeft-frame.scrollLeft
    if(x<0||x+el.offsetWidth>frame.clientWidth)frame.scrollLeft=el.offsetLeft-frame.clientWidth*.35
  }
}
function readout(){
  const list=[...new Set([...held.values()].map(v=>v.n))].sort((a,b)=>a-b)
  root.querySelector('.now').textContent=list.map(nameOf).join('  ·  ')
  root.querySelector('.rest').hidden=!!list.length
  return list
}
function down(id,n,auto=false){
  if(!key(n)||held.has(id))return
  if(!auto&&demoTimer)stopDemo()
  const release=play(n)
  held.set(id,{n,release})
  key(n).classList.add('pressed')
  const list=readout()
  if(!auto){
    practice()
    onPlay?.(n,list)
  }
}
function up(id){
  const entry=held.get(id)
  if(!entry)return
  held.delete(id)
  if(!readout().includes(entry.n))key(entry.n)?.classList.remove('pressed')
  if(prefs.sustain&&!String(id).startsWith('demo')){
    ringing.push(entry.release)
    if(ringing.length>10)ringing.shift()()
  }else entry.release()
}
function silence(){
  for(const id of held.keys()) up(id)
  for(const release of ringing.splice(0))release()
}
export function stopDemo(){
  clearTimeout(demoTimer)
  demoTimer=null
  silence()
  window.dispatchEvent(new Event('demoend'))
}
export function demonstrate(steps,callback){
  if(demoTimer){stopDemo();return}
  silence()
  setMetro(false)
  let i=0
  function next(){
    if(i===steps.length){stopDemo();return}
    const {notes,beats}=steps[i]
    callback(i++)
    notes.forEach(n=>down('demo'+n,n,true))
    const duration=beats*60000/prefs.bpm
    demoTimer=setTimeout(()=>{
      notes.forEach(n=>up('demo'+n))
      demoTimer=setTimeout(next,duration*.12)
    },duration*.88)
  }
  next()
}
export function setMetro(on){
  clearInterval(timer)
  timer=null
  beat=0
  $('#metronome')?.setAttribute('aria-pressed',on)
  if($('#metroStart'))$('#metroStart').textContent=on?'停止节拍器':'启动节拍器'
  if(!on)return
  const tick=()=>{
    play(beat===0?1350:860,true)
    $('#metronome .ico')?.animate([{transform:'rotate(-18deg)'},{transform:'rotate(18deg)'},{transform:'none'}],230)
    beat=(beat+1)%prefs.meter
  }
  tick()
  timer=setInterval(tick,60000/prefs.bpm)
}
export function metroControls(){
  return `<div class="field"><label for="tempo">速度</label><b id="speed">${prefs.bpm} BPM</b></div>
    <input id="tempo" aria-label="节拍器速度" type="range" min="40" max="200" value="${prefs.bpm}">
    <div class="field">每小节拍数<select id="meter" aria-label="每小节拍数">${[2,3,4,6].map(n=>`<option ${prefs.meter===n?'selected':''}>${n}</option>`).join('')}</select></div>
    <button id="metroStart" class="primary">${timer?'停止':'启动'}节拍器</button>`
}
document.addEventListener('input',e=>{
  let id=e.target.id
  if(id==='tempo'||id==='meter'){
    prefs[id==='tempo'?'bpm':'meter']=+e.target.value
    $('#speed').textContent=prefs.bpm+' BPM'
    if(timer)setMetro(true)
    savePrefs()
  }
})
document.addEventListener('click',e=>{if(e.target.id==='metroStart')setMetro(!timer)})
function adjustVolume(value){
  prefs.volume=+value
  setVolume(value/100)
  $('#volume').value=value
  $('#volume').style.setProperty('--level',value+'%')
  $('#mute').innerHTML=icon(value>0?'volume-2':'volume-x')
  $('#mute').title=value>0?'静音':'取消静音'
  savePrefs()
}
export function mount(handler,meter){
  onPlay=handler
  locked=!!handler
  if(locked){shift=0;prefs.meter=meter}
  root.hidden=false
  root.innerHTML=`<div class="row piano-head">
    <h2>${icon('piano',24)}模拟钢琴</h2>
    <div class="controls">${toggle('names','音名')}${toggle('labels','键盘提示')}
    <div class="volume"><button class="icon" id="mute" aria-label="切换静音"></button><input type="range" aria-label="音量" min="0" max="100" id="volume"></div>
    <button id="expand" title="放大钢琴" aria-label="放大钢琴" class="icon">${icon('maximize',19)}</button></div></div>
    <div id="keyboard"><div id="keys"></div></div>
    <div class="piano-foot row">
    <div class="transpose" ${locked?'hidden':''}><span>八度</span><button id="lower" aria-label="降低八度">${icon('minus',16)}</button><b id="octave"></b><button id="raise" aria-label="升高八度">${icon('plus',16)}</button></div>
    ${locked?toggle('hints','跟弹提示'):''}
    <div class="readout"><span class="rest">${icon('keyboard',18)}<span>点击琴键或使用电脑键盘演奏</span></span><b class="now"></b></div>
    <button id="metronome" class="outline" aria-pressed="false">${metroIcon}节拍器</button></div>`
  $('#lower').onclick=()=>{shift--;draw()}
  $('#raise').onclick=()=>{shift++;draw()}
  $('#volume').oninput=e=>adjustVolume(e.target.value)
  let last=72
  $('#mute').onclick=()=>{if(prefs.volume)last=prefs.volume;adjustVolume(prefs.volume?0:last)}
  adjustVolume(prefs.volume)
  $('#expand').onclick=()=>{
    const open=document.body.classList.toggle('expanded')
    $('#expand').innerHTML=icon(open?'minimize':'maximize',19)
    $('#expand').title=open?'缩小钢琴':'放大钢琴'
    $('#expand').setAttribute('aria-label',$('#expand').title)
    hint(target)
  }
  draw()
  $('#keyboard').scrollLeft=($('#keys').offsetWidth-$('#keyboard').clientWidth)/2
}
export function unmount(){
  document.body.classList.remove('expanded')
  if(!root.firstChild)return
  stopDemo()
  setMetro(false)
  target=[]
  root.hidden=true
}
root.addEventListener('pointerdown',e=>{
  const k=e.target.closest('.key')
  if(!k||e.button!==0)return
  e.preventDefault()
  root.setPointerCapture(e.pointerId)
  down(e.pointerId,+k.dataset.note)
})
root.addEventListener('pointermove',e=>{
  if(!root.hasPointerCapture(e.pointerId))return
  const n=+document.elementFromPoint(e.clientX,e.clientY)?.closest('.key')?.dataset.note
  if(held.get(e.pointerId)?.n!==n){
    up(e.pointerId)
    if(n)down(e.pointerId,n)
  }
})
root.addEventListener('lostpointercapture',e=>up(e.pointerId))
root.addEventListener('click',e=>{
  const k=e.target.closest('.key')
  if(k&&e.detail===0){down('enter',+k.dataset.note);setTimeout(()=>up('enter'),260)}
})
const binding=e=>e.code.replace(/^(Key|Digit)/,'')
document.addEventListener('keydown',e=>{
  if(root.hidden||$('#dialog').open||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape'&&document.body.classList.contains('expanded'))$('#expand').click()
  const id=binding(e)
  if(!e.repeat&&mapping.has(id)){
    e.preventDefault()
    down(id,mapping.get(id))
  }
})
document.addEventListener('keyup',e=>up(binding(e)))
window.addEventListener('blur',()=>{if(root.firstChild)stopDemo()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)setMetro(false)})
