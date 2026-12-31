import assert from 'node:assert/strict'
import {members} from '../src/members.js'
import {layout,distance,SUITE,dimensions} from '../src/path.js'
import {makeRoom} from '../src/room.js'
import {directory} from '../src/directory.js'
import {slices} from '../src/pet.js'
import {createLife} from '../src/life.js'
import {person} from '../src/people.js'
import * as T from 'three'
const now=1800000000
const base={updated:now-1,status:'done',request:'今天几号？',turns:1,actions:0}
const cases=[base,{...base,status:'idle',actions:10},{...base,updated:now-604801,artifact:true},{...base,request:'生成场景',artifact:true},{...base,request:'设计一个新页面',status:'working'},{...base,request:'生成图表',status:'help'},{...base,turns:4,actions:10},{...base,request:'我随口问问，1 + 1 是多少',actions:3}]
const inputs=cases.map((t,id)=>({...t,id:String(id)}))
const included=prefs=>members(inputs,prefs,now).filter(t=>t.included).map(t=>t.id)
assert.deepEqual(included({}),['5','4','3','6'])
assert.deepEqual(included({0:'in',2:'in',4:'out'}),['5','0','3','6'])
assert.deepEqual(included({5:'fired',4:'out'}),['3','6'])
const followup={...base,id:'followup',turns:3,previousWork:true,request:'好的'}
assert.equal(members([followup],{},now)[0].included,true)
assert.equal(members([followup],{followup:'fired'},now)[0].included,false)
const saved={}
const db=directory(changes=>Object.assign(saved,changes))
const users=Array.from({length:900},(_,i)=>({included:true,id:'t'+i}))
db.assign(users)
assert.equal(new Set(users.map(t=>t.nickname)).size,users.length)
assert.ok(db.rename('t0','luna'))
assert.ok(db.rename('t0','Pip'))
assert.equal(db.rename('t0','小紫'),'')
const again=directory(()=>assert.fail('should keep the saved names'))
again.load(saved);again.assign(users.reverse())
assert.equal(users.at(-1).nickname,'小紫')
for(let j=1;j<100;j++){
  const chunks=slices(users.slice(0,j))
  assert.ok(chunks.every(g=>g.length<=4&&(g.length>=2||j===1)))
  assert.equal(chunks.flat().length,j)
}
let count=0
for(const n of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,17,24,25,31,63]){
  const world=layout(n)
  assert.equal(world.seats.length,n)
  const items=[{room:SUITE,x:0,z:15},...world.seats.map(s=>({...s.visit,room:s.room}))]
  for(const r of world.rooms){
    assert.ok(r.nav.ok(r.inside))
    for(const seat of r.seats){
      assert.ok(r.nav.ok(seat.visit));assert.ok(r.nav.ok(seat.aisle))
      assert.ok(r.nav.route(seat.aisle,r.inside).length)
      assert.ok(r.nav.route(seat.aisle,{x:r.cx+8.57*r.side,z:r.cz-4.74}).length)
    }
    for(let x=r.cx-9;x<=r.cx+9;x+=.94)for(let z=r.cz-6;z<=r.cz+6;z+=1.07){
      const p=r.nav.onFloor({x,z})
      assert.ok(r.nav.ok(p))
      const path=r.nav.route(p,r.inside)
      assert.ok(path.length)
      for(let j=0;j<path.length;j++)assert.ok(r.nav.clear(j?path[j-1]:p,path[j]))
      count++
    }
  }
  for(const a of items)for(const b of items){
    if(a===b)continue
    const path=world.directions(a,b)
    assert.ok(path.length)
    assert.ok(distance(path.at(-1),b)<.001)
    if(a.room!==b.room){
      for(const id of [a.room,b.room])assert.ok(path.includes(world.zone(id).door))
    }
    count++
  }
}
console.log('Seven-day filtering, saved names, paging, desk clearance and doors passed',count,'routes')
// 从实际模型取门框中线、两块门板和通行点，覆盖走廊两侧及后排房间。
for(const room of layout(24).rooms){
  const model=makeRoom(room.side)
  model.root.position.set(room.cx,0,room.cz)
  const frame=model.root.getObjectByName('Room doorway')
  const leaves=frame.children.filter(node=>node.name==='Sliding door')
  assert.equal(leaves.length,2)
  const center=frame.getWorldPosition(new T.Vector3())
  assert.ok(Math.abs(center.x-room.side*(dimensions.offset-dimensions.wall))<1e-6)
  assert.ok(distance(center,room.door)<1e-6)
  for(const t of [0,.25,.5,.75,1,.5,0]){
    model.update(0,t)
    const positions=leaves.map(leaf=>leaf.getWorldPosition(new T.Vector3()))
    assert.ok(positions.every(p=>Math.abs(p.x-room.door.x)<1e-6))
    assert.ok(Math.abs(positions[0].z+positions[1].z-2*room.door.z)<1e-6)
    assert.ok(leaves.every(leaf=>leaf.scale.z===1))
    const gap=positions[1].z-positions[0].z-1.246
    if(t===1)assert.ok(gap>2.42)
    if(t===0)assert.ok(Math.abs(gap)<.01)
  }
}
console.log('Both door frames, rigid sliding panels and navigation thresholds line up in both rows.')
const office=layout(7),first=office.seats[4]
const seat={...first,data:{status:'done',avatar:4},boxes:[null,new T.Box3()],shade:new T.Group(),body:person(4),table:{chair:new T.Group()}}
const life=createLife(seat,office,0),saw=new Set()
for(let j=0;j<6000;j++){
  life.tick(j*.05,.05,false)
  assert.equal(Number.isFinite(seat.activityPoint.x),true)
  saw.add(seat.activity)
  if(j%10===0){
    seat.body.root.updateMatrixWorld(true)
    seat.body.root.traverse(p=>assert.ok(p.matrixWorld.elements.every(Number.isFinite)))
  }
}
for(const kind of ['fill','water','sip','walk','read','nap','stretch','dance','game','phone','snack'])assert.ok(saw.has(kind),kind)
seat.data.status='working'
for(let j=0;j<180;j++)life.tick(300+j*.05,.05,false)
assert.equal(seat.away,false)
assert.ok(distance(seat.activityPoint,{x:seat.x-.53,z:seat.z})<.01)
console.log('Simulated 5 minutes of activities, returning to work and finite pose coordinates passed.')
