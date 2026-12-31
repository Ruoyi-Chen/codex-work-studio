export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
// 障碍物包含人物宽度。沿可见顶点寻找最短的绕行路线。
export function navigator(bounds,objects){
  const corners=objects.flatMap(([l,r,b,f])=>[l-.025,r+.025].flatMap(x=>[b-.025,f+.025].map(z=>({x,z}))))
  function clear(a,b){
    for (const [l,r,u,v] of objects){
      let lo=0,hi=1
      for(const [origin,end,mn,mx] of [[a.x,b.x,l,r],[a.z,b.z,u,v]]){
        if(Math.abs(end-origin)<1e-6){
          if(origin<mn||origin>mx){lo=2;break}
        }else{
          const s=(mn-origin)/(end-origin),t=(mx-origin)/(end-origin)
          lo=Math.max(lo,Math.min(s,t));hi=Math.min(hi,Math.max(s,t))
        }
      }
      if(lo<=hi)return false
    }
    return true
  }
  function onFloor(p){
    const q={x:clamp(p.x,bounds[0],bounds[1]),z:clamp(p.z,bounds[2],bounds[3])}
    for(const [l,r,b,f] of objects){
      if(q.x<l||q.x>r||q.z<b||q.z>f)continue
      const exits=[{...q,x:l-.03},{...q,x:r+.03},{...q,z:b-.03},{...q,z:f+.03}]
      return exits.filter(ok).sort((a,b)=>distance(a,q)-distance(b,q))[0]||usable.slice().sort((a,b)=>distance(a,q)-distance(b,q))[0]
    }
    return q
  }
  const ok=p=>p.x>=bounds[0]&&p.x<=bounds[1]&&p.z>=bounds[2]&&p.z<=bounds[3]&&clear(p,p)
  const usable=corners.filter(ok)
  function route(a,b){
    if(clear(a,b))return [b]
    const nodes=[{x:a.x,z:a.z},...usable,b]
    const costs=nodes.map(()=>Infinity),prev=[],visited=new Set()
    costs[0]=0
    while(visited.size<nodes.length){
      let k=-1,best=Infinity
      for(let i=0;i<nodes.length;i++)if(!visited.has(i)&&costs[i]<best){k=i;best=costs[i]}
      if(k<0)return []
      if(k===nodes.length-1){
        const path=[]
        for(let i=k;i;i=prev[i])path.unshift(nodes[i])
        return path
      }
      visited.add(k)
      nodes.forEach((p,i)=>{
        if(visited.has(i))return
        const d=costs[k]+distance(nodes[k],p)
        if(d<costs[i]&&clear(nodes[k],p)){costs[i]=d;prev[i]=k}
      })
    }
    return []
  }
  return {onFloor,route,clear,ok}
}

export const dimensions={offset:12.46,wall:10.09,doorZ:4.30,stride:19,rear:9.45,front:19.65,entrance:16}
export const HALL=-2,SUITE=-1
const {offset,stride,rear,front,wall,doorZ}=dimensions
const hallEdge=offset-wall
export function layout(count,groups){
  // 分类已按行展平，不能重新均分，否则同一门牌下会混进下一组的工位。
  const custom=Array.isArray(groups)&&groups.length>0&&
    groups.every(g=>Number.isInteger(g?.n)&&g.n>=0&&g.n<=6)&&
    groups.reduce((sum,g)=>sum+g.n,0)===count
  const nr=custom?groups.length:Math.max(1,Math.ceil(count/6))
  const rooms=[],seats=[]
  const amount=Math.floor(count/nr)
  for(let i=0;i<nr;i++){
    const group=custom?groups[i]:null
    const n=group?.n??(amount+(i<count%nr?1:0))
    const key=String(group?.key??('room-'+i)),name=group?.name||((i+1)+' 号工作间')
    const side=i%2?1:-1,cx=side*offset,cz=-Math.floor(i/2)*stride
    const door={x:side*hallEdge,z:cz+doorZ}
    const room={i,key,name,side,cx,cz,n,door,inside:{x:cx-side*8.84,z:door.z},outside:{x:0,z:door.z},seats:[]}
    const rows=n<=2?[n]:[Math.ceil(n/2),Math.floor(n/2)]
    rows.forEach((size,row)=>{
      const z=cz+(rows.length===1?-1.4:row===0?-3.18:3.04)
      const columns=size===3?[-5.88,0,5.88]:size===2?[-3.86,3.86]:[0]
      if(size)for(const dx of columns){
        const x=cx+dx
        const seat={i:seats.length,room:i,x,z,visit:{x:x+.88,z:z-1.54},aisle:{x:x-.53,z:z-1.48}}
        seats.push(seat);room.seats.push(seat)
      }
    })
    room.nav=navigator([cx-8.96,cx+8.96,cz-4.94,cz+6.24],room.seats.map(({x,z})=>[x-2.66,x+2.66,z-1.03,z+2.65]))
    rooms.push(room)
  }
  const suite={i:SUITE,key:SUITE,name:'Pip 的办公室',cx:0,cz:(front+rear)/2,door:{x:0,z:rear},inside:{x:0,z:rear+1.07},outside:{x:0,z:rear-1.07}}
  suite.nav=navigator([-9.23,9.23,rear+.86,front-.71],[
    [-7.71,-1.60,rear+.23,rear+5.05],[2.9,8.58,rear+.1,rear+3.28],[3.05,7.78,rear+3.74,rear+5.91]
  ])
  const low=rooms.at(-1).cz-6.81
  const hall={i:HALL,key:HALL,name:'走廊',cx:0,cz:0,nav:navigator([-1.69,1.69,low+.65,rear],[])}
  const zone=i=>i===SUITE?suite:i===HALL?hall:rooms[i]
  const byKey=key=>key===SUITE?suite:key===HALL?hall:rooms.find(r=>r.key===key)
  function locate(p,forClick=false){
    if(p.z>=rear-.04&&(!forClick||p.z<=front+.16&&Math.abs(p.x)<=10.04))return suite
    if(Math.abs(p.x)<=hallEdge&&p.z>=low&&p.z<rear)return hall
    return rooms.find(r=>Math.abs(r.cx-p.x)<10.25&&Math.abs(r.cz-p.z)<7.10)
  }
  function target(p){
    const room=locate(p,true)
    return room?{...room.nav.onFloor(p),room:room.i}:null
  }
  function directions(a,b){
    const from=locate(a)||hall,to=zone(b.room)||hall
    const result=[]
    let tail=a
    const push=p=>{if(distance(tail,p)>.001){result.push(p);tail=p}}
    const local=(r,end)=>{
      if(!r.nav.clear(tail,tail))push(r.nav.onFloor(tail))
      for(const pt of r.nav.route(tail,end))push(pt)
    }
    if(from!==to){
      if(from!==hall){local(from,from.inside);push(from.door);push(from.outside)}
      if(to!==hall){push(to.outside);push(to.door);push(to.inside)}
    }
    local(to,b)
    return result
  }
  return {rooms,seats,suite,hall,zone,byKey,locate,target,directions,low}
}
