import {nameOf} from './courses.js'

let context, master, volume=.7
const samples = new Map(), pending = new Set()
const nearest = n => Math.round(n/3)*3
function load(n){
  if(samples.has(n)||pending.has(n)) return
  pending.add(n)
  fetch('./sounds/'+nameOf(n).replace('♯','s')+'.mp3')
    .then(response=>response.arrayBuffer())
    .then(data=>context.decodeAudioData(data))
    .then(buffer=>samples.set(n,buffer))
    .catch(()=>{}).finally(()=>pending.delete(n))
}
export function prepare(low=48,high=72){
  if(!context){
    context=new AudioContext({latencyHint:'interactive'})
    master=context.createGain()
    master.gain.value=volume
    master.connect(context.createDynamicsCompressor()).connect(context.destination)
  }
  for(let i=nearest(low);i<=nearest(high);i+=3) load(i)
}
export function setVolume(value){
  volume=value
  if(master) master.gain.setTargetAtTime(volume,context.currentTime,.02)
}
export function play(n,click=false){
  if(!context) prepare()
  if(context.state!=='running') context.resume()
  const now=context.currentTime, env=context.createGain()
  env.connect(master)
  const sample=nearest(n), buffer=samples.get(sample)
  let source
  if(buffer&&!click){
    source=context.createBufferSource()
    source.buffer=buffer
    source.playbackRate.value=2**((n-sample)/12)
    env.gain.value=.9
  } else {
    // Short percussive fallback while a sample is loading
    source=context.createOscillator()
    if(!click){
      source.setPeriodicWave(context.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,.45,.2,.12,.05,.04])))
      load(sample)
    }
    source.frequency.value=click?n:440*2**((n-69)/12)
    env.gain.setValueAtTime(.001,now)
    env.gain.linearRampToValueAtTime(click?.25:.32,now+.005)
    env.gain.exponentialRampToValueAtTime(.0001,now+(click?.06:4))
    source.stopTime=click?.07:4.1
  }
  source.connect(env)
  source.start(now)
  if(!buffer||click) source.stop(now+source.stopTime)
  source.onended=()=>{source.disconnect();env.disconnect()}
  return ()=>{
    const t=Math.max(now+.06,context.currentTime)
    if(env.gain.cancelAndHoldAtTime) env.gain.cancelAndHoldAtTime(t)
    else env.gain.cancelScheduledValues(t)
    env.gain.setTargetAtTime(.0001,t,.075)
    source.stop(t+.42)
  }
}
