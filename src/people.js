import {performanceRig} from './actions.js'
import * as THREE from 'three'

// 一个单位对应一个小体素。每个关节的所有方块合成一张网格。
const cube = new THREE.BoxGeometry(), matte = new THREE.MeshLambertMaterial({vertexColors:true})
const white = 0xfffae6, ink = 0x221c30, gold = 0xffbd32
function build(parent, draw, name) {
  const positions=[], normals=[], colors=[], indices=[]
  const tint = new THREE.Color()
  const {position:p,normal:n} = cube.attributes
  function box(c, x,y,z, w,h,d) {
    const count = positions.length / 3
    tint.set(c)
    for (let i=0;i<p.count;i++) {
      positions.push(x+p.getX(i)*w, y+p.getY(i)*h, z+p.getZ(i)*d)
      normals.push(n.getX(i),n.getY(i),n.getZ(i))
      colors.push(tint.r,tint.g,tint.b)
    }
    for (const i of cube.index.array) indices.push(i + count)
  }
  draw(box)
  const geo = new THREE.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals,3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors,3))
  const mesh = new THREE.Mesh(geo,matte)
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

const skinTones = [
  [0xffcca1,0xe09976,0xff8c79],
  [0xffdabd,0xf2af90,0xff988a],
  [0xc7835e,0x98523d,0xf37463],
  [0xe6aa76,0xb86b50,0xff8469]
]
// 头发、阴影、挑染、衣服、滚边、配饰、裤子、肤色
const styles = [
  [0xc45431,0x933828,0xf58443,0x37afa8,0x26656c,0x66efce,0x30405c,0],
  [0x323251,0x242339,0x504c72,0xffbe3d,0xc06f27,0xffe47c,0x3f536c,1],
  [0x9872d4,0x65469a,0xc29bfa,0x7854af,0x473178,0xff96ba,0x352949,1],
  [0x64352e,0x412532,0x945043,0x7fc767,0x386451,0xffcb31,0x4a5061,2],
  [0x20778a,0x174965,0x43bdbe,0x427ce2,0x213e77,0x83e2ff,0x293951,3],
  [0xffb741,0xba5a25,0xffdf77,0xf36255,0xb2343c,0xff6f7a,0x394465,0],
  [0x536f96,0x334461,0x91adce,0xd75884,0x972c55,0xfbb4d0,0x362d40,1],
  [0x913839,0x601e2d,0xe4795b,0xfff0c0,0xac6347,0xf17e41,0x364467,0],
  [0x356050,0x1d3c46,0x6eb7a6,0x6393ed,0x364792,0xfbd572,0x312953,3],
  [0x4c4671,0x282846,0x8e75ad,0xb882e6,0x654198,0x63e2d6,0x363046,0],
  [0xbb6178,0x793b61,0xffb0bb,0x4eb7ad,0x295165,0xffdb6c,0x314557,1],
  [0x3e2954,0x211735,0x836695,0xf59861,0x993737,0xffb4e1,0x242743,2]
]
const pipStyle=[0x176377,0x153e58,0x39b7b0,0xffaa31,0xc66129,0x5aead7,0x22435c,styles[2][7]]
const sides=[-1,1]
function makeHead(parent,k,pip,style) {
  const [hair,low,hi,,,accent,,tone]=style
  const [skin,shade,pink]=skinTones[tone]
  const head = new THREE.Group()
  parent.add(head)
  build(head,b=>{
    // 前发分成九绺，发尾的位置决定刘海形状。
    const fringe=[
      [0,2,3,2,3,4,5,4,1],
      [0,3,2,2,3,2,2,3,0],
      [-1,3,3,3,2,3,3,3,-1],
      [0,2,4,4,5,4,4,2,0],
      [0,1,2,4,3,2,3,4,0],
      [-1,3,3,4,5,4,3,2,0]
    ][k]
    b(skin,0,-1,0,16,13,15)
    b(skin,0,-7.75,0,14,1.5,13.75)
    b(shade,0,-8.42,-.6,12,.75,12)
    b(low,0,0,-4.4,17,14,8)
    b(hair,0,4.5,-.25,18,5.5,16.5)
    b(hair,0,7.6,-.4,16,1.6,14.5)
    b(hi,-4.25,8.43,1.5,3.5,.18,6)
    b(hi,-1.5,8.44,2.5,2,.18,3)
    b(hi,5,8.42,-3,1.6,.15,3)
    for(let i=0;i<9;i++) {
      const l=fringe[i], x=2*i-8, z=7.92+.09*(i%3)
      b(hair,x,(l+6.8)/2,z,2,6.8-l,1.6)
      b(low,x,l+.3,z+.05,2,.68,1.6)
      if(i===1||i===2||i===3||i===7) b(hi,x,i===1?4.9:5.3,z+.86,2,i===2?1.45:.9,.2)
    }
    for(const s of sides) {
      b(hair,8.28*s,.4,-.5,1.65,10.5,13)
      b(low,8.24*s,-1,5.9,1.48,4,2.5)
      b(skin,8.5*s,-3,2.4,2.2,3.4,3.4)
      b(shade,9.5*s,-3,2.4,.4,1.5,1.9)
      b(pink,5.7*s,-3.95,7.58,2.65,1.23,.25)
      b(low,3.55*s,1.33,7.6,2.55,.56,.3)
      b(low,8.61*s,-.1,-1.5,.43,1.2,5)
      b(hi,9.1*s,3,-.3,.2,1,5)
      if(k===5||k===0) {
        b(shade,5.84*s,-3.65,7.74,.5,.45,.2)
        b(shade,4.9*s,-4.24,7.75,.5,.45,.2)
      }
    }
    // 发髻、马尾与双辫。
    if(k===0||k===3) {
      const x = k===3 ? -4 : 4
      b(accent,x,5,-8,5,4,3)
      b(hair,x,6,-10,7,6,5)
      b(hi,x-.5,9,-10,5,1,3)
      if(k===3) {
        b(low,x,0,-9.6,6,9,4.5)
        b(hair,x,-6,-8.7,4.8,5,4)
        b(accent,x,-8.4,-9,5.1,1.5,4.3)
      }
    }
    if(k===2||k===5||k===3) for(const s of sides) {
      const x=s*8.31
      b(hair,x,-4.4,5.9,1.83,7.5,2.8)
      b(low,x,-8.2,5.9,1.9,1.3,2.85)
      if(k===2) {
        b(hair,x,-6,-1,2,6,11)
        b(low,0,-7,-5,16,4,4)
        if(pip){
          b(hi,x,-6.2,7.35,1.82,1.17,.2)
          b(hi,x,-7.4,1.7,2.08,1.15,8.6)
          if(s>0){
            b(gold,6.92,3.96,8.97,3.17,1.02,.65)
            b(gold,6.92,3.96,8.97,1.02,3.17,.65)
            b(white,6.92,3.96,9.31,.96,.96,.15)
          }
        }
      }
      if(k===5) {
        b(hair,x,-5,-5,3.5,6,5)
        b(hi,x,-9,-4,3,4,3.5)
        b(accent,x,-9.6,-4,3.5,1.5,4)
        b(hair,x,-11,-3.5,2.4,1.6,3)
      }
    }
    if(k===3||k===5) {
      const x=k===3?-7:7
      b(accent,x,2.1,9,5,1.65,.8)
      b(accent,x,2.1,9,1.65,5,.81)
      b(white,x,2.1,9.5,1.8,1.8,.6)
    }
    // 眼镜、耳机和麦克风。
    if(k===1) {
      for(const s of sides) {
        const x=s*3.87
        for(const edge of sides) {
          b(ink,x,-1.45+edge*2.55,8,6.8,.6,.72)
          b(ink,x+edge*3.14,-1.45,8,.57,4.9,.71)
        }
        b(gold,s*7.53,-.65,7.95,1,.95,.86)
        b(ink,s*8.22,-.65,5,.54,.6,6)
      }
      b(ink,0,-.9,8,1.7,.65,.73)
    }
    if(k===0||k===2||k===4) {
      const band=k===0?0x243954:white
      b(band,0,8.6,0,17,1.12,3)
      for(const s of sides) {
        b(band,s*8.72,7,0,1.55,2.3,3)
        b(band,s*9.35,3.7,0,1,6,2.8)
        b(ink,s*9.2,-1.7,1,1.61,6.2,6.3)
        b(band,s*10,-1.7,1,1.5,5.6,5.5)
        b(accent,s*10.87,-1.7,1,.55,3.6,3.5)
        b(white,s*11.18,-1.6,1,.39,1.75,1.6)
        if(k===2) {
          for(let j=0;j<3;j++) {
            b(white,s*(5.5+j*.6),9.5+j,-.1,5-j*1.5,1.1,2.6)
            if(j<2) b(accent,s*(5.5+j*.6),9.5+j,1.26,3-j*1.6,1.1,.3)
          }
        }
      }
      if(k===0) {
        b(ink,9.85,-3.3,5.8,.68,.8,5)
        b(ink,8.25,-4.55,8.2,3.85,.85,.8)
        b(ink,9.85,-4,8.2,.7,1,.8)
        b(ink,6,-5,8.5,2.28,1.65,1.4)
        b(accent,6,-5,9.25,1,.65,.25)
      }
    }
    if(k===4||k===1) {
      b(hair,2,8.5,4,4,2,3)
      b(hi,3.7,9.5,4,2,1,2)
    }
  },'portrait')
  const eyes = build(head,b=>{
    for(const s of sides) {
      b(ink,s*3.64,0,7.67,2.18,3.52,.42)
      b(ink,s*3.89,1.4,7.69,2.63,.85,.4)
      b(0x82504b,s*3.64,-1.26,7.92,1.55,.68,.18)
      b(white,s*3.64-.5,.86,7.95,.97,1,.22)
    }
  },'eyes')
  eyes.position.y = -1.49
  const mouth = build(head,b=>{
    b(0x803c43,0,0,7.65,2.3,1.75,.4)
    for (const s of sides) b(0x803c43,s*1.17,.62,7.64,.75,1.16,.35)
    b(0xff7b82,0,-.52,7.9,1.5,.62,.23)
  },'smile')
  mouth.position.y = -5.12
  let smiling
  if(pip){
    smiling=build(head,b=>{
      for(const s of sides){
        b(ink,s*3.64,.66,7.74,2.1,.98,.5)
        for(const dx of sides)b(ink,s*3.64+dx*1.18,-.03,7.74,.96,1.05,.5)
      }
    },'smiling')
    smiling.position.y=-1.54
  }
  return {head,eyes,mouth,smiling}
}

function makeTorso(parent,k,pip,style) {
  const [, , ,shirt,trim,accent,pants,tone]=style
  const [skin,shade]=skinTones[tone]
  build(parent,b=>{
    b(pants,0,12.85,0,9,3.7,6.5)
    b(shirt,0,18.5,0,10,8.6,6.5)
    b(trim,0,14.45,0,10.24,1.48,6.65)
    b(shade,0,23,0,4.5,3.5,4)
    b(white,0,21.8,2,4.8,2.1,3)
    if(pip) {
      // 橙色连帽衫，胸前缝一枚像素星星。
      b(trim,0,21.35,-2,10.6,4.12,6)
      b(shirt,0,21.91,-2.23,10.9,4,6)
      b(0xffce67,0,16.57,3.42,6.8,2.66,.54)
      b(0x154356,0,19.65,3.68,3.41,1.24,.56)
      b(0x154356,0,19.65,3.68,1.24,3.41,.56)
      b(accent,0,19.65,4.01,1.19,1.19,.21)
      for(const side of sides){
        b(white,side*2.35,20.55,3.61,.55,3.8,.43)
        b(trim,side*2.35,18.7,3.66,.78,1.1,.46)
      }
    }else if(k===1||k===5||k===4) {
      b(trim,0,21.3,-2,10.5,4.1,6)
      b(shirt,0,21.7,-2.35,10.9,4,6)
      b(accent,0,16.86,3.33,6.6,2.6,.61)
      for(const s of sides) {
        b(white,s*2,20.64,3.6,.61,3.34,.51)
        b(trim,s*2,19,3.61,.81,.85,.61)
      }
    } else {
      b(trim,0,17,3.52,7.8,4.3,.71)
      b(accent,0,17,3.86,4.1,2.35,.53)
      for(const s of sides) {
        b(trim,s*3.18,21,3.47,1.61,4,.63)
        b(gold,s*3.18,19.44,3.91,1,1,.42)
      }
    }
  },'jacket')
  return sides.map(s=>{
    const upper=build(parent,b=>{
      b(shirt,0,0,.5,3.4,3.65,1.1)
      if(k!==5&&!pip) b(accent,0,0,.62,3.5,3.74,.17)
    },'sleeve')
    const fore=build(parent,b=>{
      b(shirt,0,0,.34,3.26,3.45,1)
      b(trim,0,0,.85,3.35,3.54,.29)
    },'cuff')
    const hand=build(parent,b=>{
      b(skin,0,.17,0,3.22,2.31,3.6)
      b(skin,-s*1.52,.06,.12,1.13,1.87,1.75)
      for(let i=-1;i<=1;i++) b(skin,i*1.05,-.27,2.05,.92,1.7,1.15-.32*Math.abs(i))
    },'hand')
    return {s,upper,fore,hand,shoulder:new THREE.Vector3(s*6.25,21.27,0),elbow:new THREE.Vector3()}
  })
}

const axis=new THREE.Vector3(0,0,1), direction=new THREE.Vector3()
function connect(mesh,from,to,thickness=1) {
  direction.subVectors(to,from)
  mesh.position.copy(from)
  mesh.scale.set(thickness,thickness,direction.length())
  mesh.quaternion.setFromUnitVectors(axis,direction.normalize())
}

export function person(index=0,{outfit='',standing=false}={}) {
  const pip=outfit==='pip'
  const k=((Math.floor(index)%6)+6)%6
  const style=pip?pipStyle:styles[index%styles.length]||styles[k]
  const [, , , ,trim,accent,pants]=style
  const root=new THREE.Group(), rig=new THREE.Group(), torso=new THREE.Group()
  root.name=pip?'Pip':'agent-'+index
  root.add(rig)
  rig.add(torso)
  rig.scale.setScalar(1/16)
  const arms=makeTorso(torso,k,pip,style),actions=performanceRig(torso,build)
  const originallyStanding=standing
  const {head,eyes,mouth,smiling}=makeHead(torso,k,pip,style)
  const feet=sides.map(s=>{
    const leg=build(rig,b=>{
      b(pants,0,-4,0,3.77,8.65,4.1)
      b(pip?0x17384e:trim,0,-8,0,4.1,1.65,4.2)
      b(pip?0xfff1dc:accent,0,-10,.8,4.24,2.7,6.11)
      b(pip?0x164556:white,0,-11.85,.8,4.4,1.04,6.42)
      b(white,0,-10.2,3.56,4,1.8,1.46)
      if(pip)for(let j=0;j<2;j++)b(0xaaa6b0,0,-8.7,2.17+j*.95,2.52,.32,.34)
    },'leg')
    if(!standing)build(leg,b=>b(pants,0,0,-3.4,4,3.82,9),'thigh')
    leg.position.set(s*2.37,12.87,standing?0:6.75)
    return leg
  })
  const phase=(k+1)*2.46
  let prior=0,steps=0,motion=0,joy=0
  function update(t,state,distance,action=null,upright=false) {
    const standing=originallyStanding||upright
    const dt=Math.min(.13,Math.max(0,t-prior))
    prior=t
    const walking=standing&&state==='walking',happy=state==='happy'||pip&&state==='done'
    motion+=((walking?1:0)-motion)*(1-Math.exp(-dt*19))
    joy+=((happy?1:0)-joy)*(1-Math.exp(-dt*9))
    if(walking)steps+=distance==null?dt*11:Math.min(distance*3.75,dt*20)
    const step=Math.sin(steps)*motion
    const time=t+phase
    const work=!standing&&state==='working'
    const help=!standing&&state==='help', done=!standing&&state==='done'
    const breath=Math.sin(time*2.9)
    const type=Math.sin(time*17.8+Math.sin(time*4))
    const wave=Math.sin(time*8.6)
    const celebrate=done?Math.max(0,Math.cos(time*1.12))**6:0
    torso.rotation.z=0
    torso.rotation.y=.087*step
    torso.position.set(.31*step, Math.abs(step)*.71+joy*(1+Math.sin(time*7))*.22+breath*.15+(work ? .07*Math.abs(type) : 0), work ? .47 : 0)
    head.position.set(0,32+.13*breath,0)
    head.rotation.set(
      (standing ? -.104-.062*joy : help ? -.14 : work ? .022 : done ? -.085 : -.044)+.024*breath+(work ? .024*type : 0),
      (standing ? 0 : work ? .25 : .16)+Math.sin(time*1.9)*(standing ? .053 : work ? .045 : .13),
      .033*step+joy*.109+(help ? .073*wave : .027*Math.sin(time*2.4))
    )
    const blink=(time%(3.26+.1*k))
    eyes.scale.y = blink < .13 ? .15+.85*Math.abs(1-blink/.065) : 1
    if(smiling){
      smiling.visible=joy>.54
      eyes.visible=!smiling.visible
    }
    mouth.scale.set(help ? .45 : 1+joy*.18, help ? 1.26 : joy>.12?.73+.62*joy : done ? 1.12 : work ? .49 : .69, 1)
    for (let i=0;i<2;i++) {
      const {s,upper,fore,hand,shoulder,elbow}=arms[i]
      const palm=hand.position
      const lift=work?Math.max(0,s*type):0
      const leg=feet[i]
      if(!originallyStanding)leg.children[0].visible=!standing
      leg.position.set(s*2.37,12.87,standing?0:6.75)
      leg.rotation.set(.033*Math.sin(time*3.2+s),0,0)
      hand.visible=true
      if(standing){
        const swing=s*step,a=swing*.54,relax=1-motion
        feet[i].rotation.set(a,s*.12*relax,s*.04*relax)
        feet[i].position.y=12.38*Math.cos(a)+Math.sin(a)*(a>0?4.01:-2.41)+Math.max(0,-s*Math.cos(steps))*motion*2.25
        elbow.set(s*(6.63+relax*.6),16.9+relax*.73,swing*2.28+relax*.84)
        palm.set(s*(6.92-relax*3.36),12.42+relax*3.31+swing*swing,swing*4.8+1.1+relax*2.55)
        hand.visible=motion>.52
        hand.rotation.x=1.5-swing*.31
      }else if(help&&s===-1) {
        elbow.set(-11.3,21.8,4.75)
        palm.set(-13.24+wave*1.65,30+.54*wave,8.25)
        hand.rotation.set(-1.3,.1,-.29*wave)
      } else {
        const up=s<0?celebrate:0
        const drift=work?Math.sin(time*4.35+s)*1.35:0
        elbow.set(s*(7.06+up*3.3),19.24+lift*.54+up*1.5,5.9)
        palm.set(.57+s*(work?4.42:6.8)+drift+s*up*3,19.13+1.38*lift+up*7.52,work?14.56+.58*Math.sin(time*6+s):12.25-up*4.4)
        hand.rotation.set(-.03-.17*lift-up*1.08,-s*.12,0)
      }
    }
    actions.pose(arms,head,eyes,torso,time,action?.kind,action?.phase)
    for(const {upper,fore,elbow,shoulder,hand} of arms){
      const palm=hand.position
      connect(upper,shoulder,elbow)
      connect(fore,elbow,palm,.93)
    }
  }
  update(0,'idle')
  return {root,update,head}
}
