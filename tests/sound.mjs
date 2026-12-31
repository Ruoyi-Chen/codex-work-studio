import assert from 'node:assert/strict'
import {createSound} from '../src/sound.js'

// Exercise the generated samples and playback decisions without using speakers.
const played=[]
let clock=0,ctx
performance.now=()=>clock
const host=globalThis.window=new EventTarget()
class Audio {
  constructor(){
    ctx=this
    this.state='running'
    this.sampleRate=48000
    this.gain={value:0,setTargetAtTime(value){this.value=value}}
  }
  createGain(){return {gain:this.gain,connect(){}}}
  createBuffer(channels,length){
    assert.equal(channels,1)
    const wave=new Float32Array(length)
    return {getChannelData:()=>wave}
  }
  createBufferSource(){return {connect(){},start(){played.push(this.buffer.getChannelData(0))}}}
  async resume(){throw Error('Needs a gesture')}
  async close(){this.state='closed'}
}
const absent=createSound()
absent.play('tap')
host.AudioContext=class {constructor(){throw Error('No audio device')}}
absent.play('done')
absent.destroy()

host.AudioContext=Audio
const sound=createSound()
assert.equal(sound.enabled,true)
assert.equal(sound.volume,35)
const refresh=(a,b='done',props={},issue='')=>{
  clock+=3000
  sound.update([{id:'a',status:a,...props},{id:'b',status:b}],issue)
}
refresh('help','done')
refresh('help','done')
refresh('working','working')
assert.equal(ctx,undefined,'initial sync must be silent')
host.dispatchEvent(new Event('pointerdown'))
assert.equal(ctx.gain.value,.35)
assert.equal(played.length,0)

refresh('done','help')
refresh('done','help')
assert.equal(played.length,1,'one alert per snapshot, help wins')
assert.equal(played[0].length,.224*ctx.sampleRate)
refresh('done','done')
assert.equal(played.length,2)
refresh('done','done',{replyNumber:3,unread:false})
refresh('done','done',{replyNumber:3,unread:true})
refresh('working','done',{},'disconnected')
refresh('help','done')
assert.equal(played.length,2,'ignore receipt changes and reconnection')
refresh('done','done',{replyNumber:4})
refresh('done','done',{replyNumber:5,unread:true})
assert.equal(played.length,4)
sound.play('help')
assert.equal(played.length,4,'throttle notification bursts')
sound.set({enabled:false})
assert.equal(ctx.gain.value,0)
refresh('help')
sound.set({enabled:true,volume:-10})
sound.play('tap')
assert.equal(played.length,4)
sound.set({volume:120})
assert.equal(ctx.gain.value,1)
refresh('help')
assert.equal(played.length,4,'no backlog after unmuting')
for(const cue of ['tap','door','room','sent','preview']){
  sound.play(cue)
  sound.play(cue)
}
assert.equal(played.length,9)
assert.equal(new Set(played).size,6,'all sounds cached, preview plays the completion effect')
for(const wave of played){
  assert.ok(wave.length<=ctx.sampleRate*.25)
  assert.ok(wave[0]===0&&wave.at(-1)===0)
  const peak=Math.max(...wave.map(Math.abs))
  assert.ok(peak>.02&&peak<.25)
}
ctx.state='suspended'
refresh('working')
sound.play('door')
await Promise.resolve()
clock+=1000
ctx.state='running'
ctx.onstatechange()
assert.equal(played.length,9,'discard stale sound after resume')
ctx.state='suspended'
sound.play('sent')
ctx.state='running'
ctx.onstatechange()
assert.equal(played.length,10)
sound.destroy()
host.dispatchEvent(new Event('keydown'))
sound.play('room')
assert.equal(ctx.state,'closed')
assert.equal(played.length,10)
console.log('Sound envelopes, gesture unlock, volume, mute, task changes, reconnect and throttling passed.')
