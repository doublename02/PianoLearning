import {lessons,stages,nameOf} from './courses.js'
import {progress,available,sync,connected,disconnect,upload,save,total,dayKey} from './progress.js'
import {$,icon,mount,unmount,toggle,hint,demonstrate,stopDemo,metroControls} from './piano.js'

const routes=[['home','house','学习首页'],['courses','book-open','课程目录'],['practice','piano','自由练习'],['history','chart-no-axes-column','学习记录']]
const num=i=>String(i+1).padStart(2,'0')
const done=()=>Object.keys(progress.done).length
const first=()=>lessons.find(l=>!progress.done[l.id])?.id??0
const current=()=>progress.cursor&&!progress.done[progress.cursor.id]?progress.cursor.id:first()
const bar=(n,max)=>`<div class="track"><div style="width:${n/max*100}%"></div></div>`
const heading=(name,desc)=>`<div class="page-title"><h1>${name}</h1><p>${desc}</p></div>`
const go=id=>'#lesson/'+id
const clock=min=>`<span class="time">${icon('clock-3',16)}${min} 分钟</span>`
const stageCount=i=>lessons.filter(l=>l.stage===i&&progress.done[l.id]).length
const topArea=$('#top'),below=$('#below'),dialog=$('#dialog')
let page, lesson, step, demo=-1, toastTimer, selected=0
$('nav').innerHTML=routes.map(([id,i,name])=>`<a href="#${id}">${icon(i,18)}${name}</a>`).join('')
$('#settings').innerHTML=icon('settings',21)
function toast(message){
  clearTimeout(toastTimer)
  $('#toast').textContent=message
  $('#toast').classList.add('visible')
  toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3400)
}
function modal(title,html){
  stopDemo()
  dialog.innerHTML=`<div class="row"><h2>${title}</h2><button class="icon" id="close" aria-label="关闭">${icon('x')}</button></div>${html}`
  $('#close').onclick=()=>dialog.close()
  dialog.showModal()
}
dialog.addEventListener('click',e=>{
  if(e.target===dialog){
    const r=dialog.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
  }
})
dialog.onclose=()=>{dialog.innerHTML=''}
$('#settings').onclick=()=>modal('练习设置',`<div class="options">${toggle('names','琴键音名')}${toggle('labels','电脑键盘提示')}${toggle('sustain','延音踏板')}${toggle('hints','课程跟弹提示')}</div>
  <p>每次切换页面时会松开所有琴键。延音开启后，最近 10 个音将自然衰减。</p>
  <p>钢琴采样来自 <a href="https://github.com/Tonejs/audio/tree/master/salamander" target="_blank" rel="noopener">Alexander Holm · Salamander</a>，以 <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a> 授权，部分琴键由相邻采样变调。</p>`)
document.addEventListener('click',e=>{
  if(e.target.closest('#metronome'))modal('节拍器',metroControls())
})
const states={local:'同步进度',ok:'已同步',busy:'同步中…',error:'同步失败',pending:'待同步'}
function syncButton(){
  $('#github').innerHTML=icon('github',18)+'<span>'+states[sync.state]+'</span>'
  $('#github').title='GitHub · '+states[sync.state]
  $('#github').setAttribute('aria-label',$('#github').title)
  if(dialog.open&&$('#syncPanel'))renderSync()
}
function renderSync(){
  const busy=sync.state==='busy'
  $('#syncPanel').innerHTML=`<p>将已完成的课程、当前课和每日练习统计合并到你的 GitHub Secret Gist。持有链接的人也能查看记录。</p>
    <div class="notice" id="syncInfo"></div>
    ${connected()?`<button id="send" class="primary" ${busy?'disabled':''}>${icon('refresh-cw',16)}${busy?'正在同步…':'立即同步'}</button>
    <button id="unlink" ${busy?'disabled':''}>断开连接</button>`:`
    <a class="tokenlink" href="https://github.com/settings/tokens/new?scopes=gist&description=PianoStep" target="_blank" rel="noopener">在 GitHub 创建令牌 ${icon('external-link',15)}</a>
    <p>仅勾选 <b>gist</b> 权限（可读写你账号中的所有 Gist），设置较短的有效期。请勿把令牌发给他人。</p>
    <input id="token" type="password" placeholder="粘贴 GitHub 访问令牌" autocomplete="off" aria-label="GitHub 访问令牌">
    <button class="primary" id="link" disabled>${icon('github',18)}连接并同步</button>`}
    <p>令牌仅在本页内存中使用。连接后自动同步，刷新或换设备后需重新连接同一账号。断开连接会保留本地和云端记录。</p>`
  $('#syncInfo').textContent=sync.message||(connected()?states[sync.state]+(sync.updated?' · 上次同步 '+new Date(sync.updated).toLocaleTimeString():''):'当前仅保存在此浏览器')
  if(connected()){
    $('#send').onclick=()=>upload()
    $('#unlink').onclick=disconnect
  }else{
    $('#token').oninput=e=>$('#link').disabled=!e.target.value.trim()
    $('#link').onclick=()=>upload($('#token').value)
  }
}
$('#github').onclick=()=>{modal('GitHub 进度同步','<div id="syncPanel"></div>');renderSync()}
window.addEventListener('syncstate',syncButton)
syncButton()
function week(){
  const now=new Date(),start=now.getDate()-(now.getDay()+6)%7
  return Array.from({length:7},(_,i)=>dayKey(new Date(now.getFullYear(),now.getMonth(),start+i)))
}
function weekly(){
  const days=week()
  const count=days.filter(d=>progress.days[d]).length
  return `<div class="row"><h3>本周练习</h3><div class="streak">${icon('flame',19)}<b>${count}</b> 天</div></div>
    <div class="week">${days.map((d,i)=>`<div class="${d===dayKey()?'today ':''}${progress.days[d]?'active':''}" title="${d} · ${total([d]).notes} 次按键"><span>${'一二三四五六日'[i]}</span><i>${progress.days[d]?icon('check',17):''}</i></div>`).join('')}</div>
    <div class="progress"><div class="row"><strong>课程进度</strong><span><b>${done()}</b> / 36 课</span></div>${bar(done(),36)}</div>`
}
function home(){
  const l=lessons[current()]
  topArea.innerHTML=`<div class="dashboard">
    <div class="hero"><div class="eyebrow">${icon('book-open',16)}${stages[l.stage][0]}<em></em>第 ${num(l.id)} 课</div>
    <h1>${l.title}</h1><p>${l.subtitle}</p>
    <div class="cta"><a class="primary" href="${go(l.id)}">${icon('play',17)}${done()===36?'重新学习':progress.cursor||done()?'继续学习':'开始学习'}</a>${clock(l.min)}</div></div>
    <aside class="panel" id="weekly">${weekly()}</aside></div>`
  below.innerHTML=`<div class="row section-title"><h2>学习路线</h2><a href="#courses">查看全部课程 ${icon('arrow-right',17)}</a></div>
  <div class="stages">${stages.map(([title,desc,i],idx)=>`<a class="stage panel stage-${idx}" href="#courses/${idx}">
    <div class="badge">${icon(i,26)}</div><div class="stage-info"><small>阶段 ${num(idx)} · ${stageCount(idx)}/6 课</small><h3>${title}</h3></div>${icon('chevron-right',18)}<p>${desc}</p>${bar(stageCount(idx),6)}</a>`).join('')}</div>`
}
function catalog(stage){
  selected=stage
  topArea.innerHTML=heading('课程目录','6 个阶段 · 36 节互动课，可从任意一课开始。')+`
  <div class="catalog"><div class="stage-list">${stages.map(([title,,ic],i)=>`<a class="stage-${i} ${stage===i?'selected':''}" href="#courses/${i}"><div class="badge">${icon(ic)}</div>${title}<small>${stageCount(i)}/6</small></a>`).join('')}</div>
  <section class="panel lesson-list"><div class="row"><h2>${stages[stage][0]}</h2><span>阶段 ${num(stage)}</span></div>
  ${lessons.filter(l=>l.stage===stage).map(l=>`<a href="${go(l.id)}"><b class="number ${progress.done[l.id]?'finished':''}">${progress.done[l.id]?icon('check'):num(l.id)}</b>
    <div><h3>${l.title}</h3><p>${l.subtitle}</p></div>${clock(l.min)}${icon('chevron-right',18)}</a>`).join('')}</section></div>`
}
function duration(seconds){
  if(seconds<60)return seconds+' 秒'
  return Math.floor(seconds/60)+' 分 '+seconds%60+' 秒'
}
function history(){
  const all=total(), days=Object.keys(progress.days).sort().reverse()
  topArea.innerHTML=heading('学习记录','从第一次按键开始统计，连续按键间隔超过 15 秒时暂停计时。')+`
    <div class="stats">${[['累计练习',duration(all.seconds)],['练习天数',days.length+' 天'],['累计按键',all.notes+' 次'],['完成课程',done()+' / 36']].map(([a,b])=>`<div class="panel"><small>${a}</small><h2>${b}</h2></div>`).join('')}</div>
    <div class="reports"><section class="panel"><h2>每日练习</h2>${days.map(d=>`<div class="row"><span>${d}</span><span>${total([d]).notes} 次按键</span>${duration(total([d]).seconds)}</div>`).join('')||'<p>弹奏第一个音后，这里会显示练习记录。</p><a class="primary" href="#practice">自由练习</a>'}</section>
    <section class="panel"><h2>已完成课程</h2>${Object.keys(progress.done).sort((a,b)=>progress.done[b]-progress.done[a]).map(id=>`<a class="row" href="${go(id)}">${icon('circle-check',18)}${lessons[id].title}<small>${dayKey(new Date(progress.done[id]))}</small></a>`).join('')||'<p>完成跟弹后，课程会自动记在这里。</p><a href="#courses" class="primary">选择课程</a>'}</section></div>`
}
function practicePage(){
  topArea.innerHTML=heading('自由练习','弹奏黑白键，或使用琴键上标注的电脑按键。切换八度可探索全部 88 个音。')
  below.innerHTML=`<section class="panel help"><h2>练习灵感</h2><p>试着依次按下 Q、W、E、R、T，再倒序弹回来。熟悉后，试试同时按下 Q、E、T，听一个 C 大三和弦。</p><a href="#courses/3">学习和弦与伴奏 ${icon('arrow-right',16)}</a></section>`
}
function route(){
  const [id,part]=location.hash.slice(1).split('/')
  if(dialog.open)dialog.close()
  unmount()
  lesson=null
  step=0
  demo=-1
  topArea.innerHTML=below.innerHTML=''
  page=['home','courses','practice','history','lesson'].includes(id)?id:'home'
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+(page==='lesson'?'courses':page)))
  $('#instrument').hidden=true
  if(page==='home'){home();mount()}
  if(page==='courses')catalog(stages[+part]?+part:lessons[current()].stage)
  if(page==='history')history()
  if(page==='practice'){practicePage();mount()}
  if(page==='lesson')startLesson(lessons[+part]||lessons[0])
  window.scrollTo(0,0)
}
window.addEventListener('progressmerged',()=>{
  if(page==='home')home()
  if(page==='courses')catalog(selected)
  if(page==='history')history()
})
$('#instrument').addEventListener('pointerdown',updateDays)
document.addEventListener('keydown',updateDays)
function updateDays(){
  if(page==='home'&&!progress.days[dayKey()])requestAnimationFrame(()=>{
    if($('#weekly'))$('#weekly').innerHTML=weekly()
  })
}

// Position diatonic steps on alternating lines and spaces.
function staff(l){
  const bass=l.id===7, width=72+l.steps.length*44
  const clef=bass?'<path d="M10 61C42 44 34 15 18 19C10 21 8 33 15 33C21 34 21 25 15 26C18 15 44 28 10 61" fill="currentColor"/><circle cx="36" cy="22" r="2"/><circle cx="36" cy="32" r="2"/>':
    '<path d="M24 68C7 44 39 38 34 55C30 70 5 62 12 43C16 31 39 19 25 4C12 12 32 73 26 79Q21 85 15 78" stroke="currentColor" stroke-width="3" fill="none"/><circle cx="16" cy="76" r="3"/>'
  return `<svg viewBox="0 0 ${width} 88" class="score" aria-label="五线谱练习">${[17,27,37,47,57].map(y=>`<path d="M3 ${y}H${width}" stroke="#99958e"/>`).join('')}${clef}
    ${l.steps.map(({notes,beats},i)=>{
      const n=notes[0], x=60+i*44
      const y=57-(Math.floor(n/12)*7+'CDEFGAB'.indexOf(nameOf(n)[0])-(bass?25:37))*5
      const dir=y>37?-1:1, stem=x-5*dir
      return `<g data-staff="${i}" stroke="currentColor">${y<17||y>57?`<path d="M${x-10} ${y}h20"/>`:''}
      <ellipse cx="${x}" cy="${y}" rx="5.5" ry="4" transform="rotate(-18 ${x} ${y})" stroke-width="2" fill="${beats>=2?'white':'currentColor'}"/>
      ${beats<4?`<path d="M${stem} ${y}v${dir*29}${beats===.5?'q12 '+(-10*dir)+' 6 '+(-18*dir):''}" stroke-width="1.8" fill="none"/>`:''}
      ${[1.5,3].includes(beats)?`<circle cx="${x+10}" cy="${y}" r="1.5"/>`:''}</g>`
    }).join('')}</svg>`
}
function startLesson(l){
  lesson=l
  progress.cursor={id:l.id,t:Date.now()}
  save()
  topArea.innerHTML=`<a class="back" href="#courses/${l.stage}">${icon('arrow-left',16)} ${stages[l.stage][0]}　/　第 ${num(l.id)} 课</a>
    <section class="panel study"><div class="row"><h1>${l.title}</h1>${clock(l.min)}</div><p>${l.body}</p>
    <div class="guide">${icon('hand',18)}<span>${l.guide}</span></div>
    ${l.stage===1?staff(l):''}
    <div class="exercise"><button class="outline" id="demo">${icon('play',15)}播放示范</button>
    <div class="steps">${l.steps.map(s=>`<div class="step" title="${s.beats} 拍">${s.notes.map(nameOf).join('+')}${l.stage===1?`<small>${s.beats} 拍</small>`:''}</div>`).join('')}</div>
    <button class="icon" title="重新开始" aria-label="重新开始" id="reset">${icon('rotate-ccw',18)}</button></div>
    <div class="row"><div id="feedback" role="status"></div><span id="stepCount"></span></div>
    <div id="complete" hidden></div></section>`
  below.innerHTML='<p class="explain">跟弹检查音高和同时按下的和弦。节奏、手型和力度请对照示范与提示自行练习。单手操作鼠标时，可使用电脑键盘完成和弦。</p>'
  mount(evaluate,l.meter)
  $('#demo').onclick=()=>demonstrate(l.steps,i=>{
    demo=i
    $('#demo').innerHTML=icon('pause',15)+'停止示范'
    renderStep()
  })
  $('#reset').onclick=()=>{stopDemo();step=0;renderStep()}
  renderStep()
}
window.addEventListener('demoend',()=>{
  if(!lesson||!$('#demo'))return
  demo=-1
  $('#demo').innerHTML=icon('play',15)+'播放示范'
  renderStep()
})
function renderStep(){
  const i=demo<0?step:demo,l=lesson,s=l.steps[i]
  hint(s?.notes)
  document.querySelectorAll('.step').forEach((el,j)=>{
    el.classList.toggle('past',j<i)
    el.classList.toggle('current',j===i)
    if(i===j)el.parentElement.scrollLeft=el.offsetLeft-el.parentElement.clientWidth*.3
  })
  document.querySelectorAll('[data-staff]').forEach((el,j)=>el.classList.toggle('active',i===j))
  $('#stepCount').textContent=Math.min(step,l.steps.length)+' / '+l.steps.length
  $('#feedback').className=''
  $('#complete').hidden=!!s
  if(s)$('#feedback').textContent=(demo>=0?'示范中 · ':s.notes.length>1?'请同时按下 ':'请弹奏 ')+s.notes.map(nameOf).join(' + ')
  else{
    $('#feedback').textContent='✓ 跟弹完成，进度已记录'
    $('#complete').innerHTML=`<button class="outline" id="again">再练一次</button><a class="primary" href="${l.id===35?'#history':go(l.id+1)}">${l.id===35?'查看学习记录':'下一课'}${icon('arrow-right',16)}</a>`
    $('#again').onclick=()=>$('#reset').click()
  }
}
function evaluate(n,list){
  const s=lesson.steps[step]
  if(!s)return
  if(!s.notes.includes(n)){
    $('#feedback').className='wrong'
    $('#feedback').textContent='弹了 '+nameOf(n)+'，试试 '+s.notes.map(nameOf).join(' + ')
    return
  }
  if(s.notes.length>1&&(!s.notes.every(note=>list.includes(note))||list.length!==s.notes.length)){
    $('#feedback').textContent='按住这一组音，松开其他琴键 · '+s.notes.map(nameOf).join(' + ')
    return
  }
  if(++step===lesson.steps.length){
    progress.done[lesson.id]=Date.now()
    progress.cursor={id:lesson.id+1<36?lesson.id+1:first(),t:Date.now()}
    save()
    upload()
  }
  renderStep()
}
window.addEventListener('hashchange',route)
route()
if(!available)toast('浏览器存储不可用，刷新前请同步进度。')

