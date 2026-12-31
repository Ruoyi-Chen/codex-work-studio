import * as T from 'three'
import {deskAction,motionNames} from './actions.js'
import {distance} from './path.js'
import {shadow} from './station.js'
const smooth=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)}
const angles=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const destinies=['fill','water','sun','read','walk','stretch']
const nowAt=(p,room)=>({x:p.x+room.cx,z:p.z+room.cz})

// 每个房间一次只让一位员工离座。复工、需要帮助或老板来访时按原路回工位。
export function createLife(seat,floor,now){
  const {body,table,i,x,z}=seat,room=floor.rooms[seat.room],chair={x:x-.53,z},aisle=floor.seats[i].aisle
  const seed=i*5+seat.data.avatar+1
  const root=body.root
  const point={...chair}
  let prior=seat.data.status,visitor=-1
  let stage='sitting',start=now,trip='fill',sequence=room.i%2?0:1,walk=[],facing=0
  let leaveAt=now+4.3+room.i*2.1+room.seats.findIndex(s=>s.i===i)*4.71
  if(room.roamer===i)room.roamer=null
  root.position.set(-.53,0,0);root.rotation.y=0;table.chair.position.z=0
  if(!seat.shade)seat.shade=shadow(seat.root,0,.068,0,1.84,1.46,.35)
  seat.shade.visible=false
  const box=seat.boxes[1]
  function stageAt(s,time){stage=s;start=time}
  function depart(t){
    room.roamer=i;trip=destinies[sequence++%destinies.length]
    stageAt('rise',t)
    const d={
      fill:{x:room.side*8.57,z:-4.74},water:{x:room.side*8.66,z:-3.79},
      sun:{x:room.side*1.09,z:-4.88},read:{x:-room.side*7.67,z:-4.66},
      walk:{x:room.side*6.81,z:6.05},stretch:{x:room.side*.86,z:6.08}
    }[trip]
    const goal=room.nav.onFloor(nowAt(d,room))
    walk=room.nav.route(aisle,goal)
  }
  function goBack(t){
    if(stage==='rise'){stageAt('sit',t-.54*(1-(t-start)/.54));return}
    stageAt('return',t)
    walk=room.nav.route(point,aisle)
  }
  function tick(t,dt,visited){
    if(visited&&visitor<0)visitor=t
    if(!visited)visitor=-1
    const status=seat.data.status,busy=status==='working'||status==='help'
    if(prior!==status){
      if(status==='done')leaveAt=t+7.6+i%3
      prior=status
    }
    if((busy||visited)&&!['sitting','return','sit'].includes(stage))goBack(t)
    if(stage==='sitting'&&!busy&&!visited&&t>leaveAt&&room.roamer==null&&t>(room.nextTrip||0))depart(t)
    const elapsed=t-start
    const was={...point}
    let action=null,moving=false,upright=false
    if(stage==='sitting'){
      facing=0
      action=deskAction(t,seed,status)
      if(visited&&status==='done')action=t-visitor<2.6?{kind:'wave',phase:(t-visitor)/2.6}:{kind:'look',phase:.52}
    }else if(stage==='rise'||stage==='sit'){
      const f=stage==='rise'?smooth(elapsed/.54):1-smooth(elapsed/.54)
      table.chair.position.z=-Math.sin(Math.PI*f)*.52
      point.x=chair.x;point.z=z+(aisle.z-z)*f
      facing=0;upright=f>.52
      if(elapsed>=.54){
        table.chair.position.z=0
        if(stage==='rise')stageAt('out',t)
        else{
          room.roamer=null;room.nextTrip=t+3.5
          leaveAt=t+22.3+(i%4)*3.2;stageAt('sitting',t)
        }
      }
    }else if(stage==='out'||stage==='return'){
      upright=true
      let left=dt*(visited||busy?9.2:3.74)
      while(left>0&&walk.length){
        const p=walk[0],d=distance(point,p)
        facing=angles(point,p)
        if(d<=left){Object.assign(point,p);walk.shift();left-=d}
        else{point.x+=(p.x-point.x)*left/d;point.z+=(p.z-point.z)*left/d;left=0}
        moving=true
      }
      if(!walk.length)stageAt(stage==='out'?'activity':'sit',t)
    }else{
      upright=true
      const length=trip==='fill'?6.1:trip==='walk'?2.6:4.9
      if(trip==='water')facing=Math.PI/2*room.side
      else if(['walk','stretch'].includes(trip))facing=.25
      else if(trip==='read')facing=elapsed<1.3?Math.PI:.14
      else if(trip==='fill'&&elapsed>2)facing=.26
      else facing=Math.PI
      if(trip==='fill'&&elapsed>2)action={kind:'sip',phase:(elapsed-2)/(length-2)}
      else action={kind:trip==='walk'?'look':trip,phase:elapsed/(trip==='fill'?2:length)}
      if(elapsed>=length)goBack(t)
    }
    const delta=facing-root.rotation.y
    root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*12))
    root.position.set(point.x-x,0,point.z-z)
    seat.shade.position.set(point.x-x,.068,point.z-z)
    seat.shade.visible=stage!=='sitting'
    box.setFromCenterAndSize(new T.Vector3(point.x,1.4,point.z),new T.Vector3(1.72,2.8,1.38))
    body.update(t,moving?'walking':upright?'idle':status,distance(was,point),action,upright)
    seat.activity=action?.kind||(moving?'walk':'rest')
    seat.activityText=motionNames[seat.activity]
    seat.away=stage!=='sitting'
    seat.activityPoint=point
  }
  return {tick}
}
