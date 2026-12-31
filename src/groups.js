// A room is a view of a category. The persisted mapping is by thread ID,
// never by the current position in the list or by its changing status.
const defaults=[
  ['video','视频创作','视频、剪辑、剪映、拍摄、口播、分镜、脚本创作、字幕、直播、短片、转场、配音、封面、小红书、抖音、选题、成片、录屏、video、ffmpeg、vlog、reels'],
  ['print','3D 打印','3D打印、3D 打印、打印机、拓竹、切片、耗材、支撑面、打样、试打、建模、打印件、打印板、打印参数、立体打印、stl、3mf、petg、tpu、pla、bambu、openscad、3d-print、3d print'],
  ['dev','软件开发','开发、软件、编程、插件、代码、仓库、安装、修复、调试、部署、接口、自动化、桌宠、工作室、登录流程、网页、网站、程序、系统设置、服务器、客户端、github、codex、api、app、swift、python、node.js、webgl、debug'],
  ['general','日常事务','']
]
const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().trim()
export const terms=s=>[...new Set(String(s||'').split(/[、，,;；\n]/u).map(x=>x.trim()).filter(Boolean))]
export const builtin=id=>defaults.some(d=>d[0]===id)
export function grouping(data={}){
  const custom=Array.isArray(data.categories)?data.categories:[]
  const categories=new Map(defaults.map(([id,name,words])=>[id,{id,name,words}]))
  for(const c of custom){
    if(!c||!/^([a-z0-9-]{1,52})$/.test(c.id)||typeof c.name!=='string'||!c.name.trim()||
       typeof c.words!=='string'||c.words.length>480||[...c.name].length>12)continue
    categories.set(c.id,{id:c.id,name:c.name,words:c.words})
  }
  const manual=new Map(Object.entries(data.manual||{}).filter(([,id])=>categories.has(id)))
  return {categories:[...categories.values()],manual}
}
export function serialize(groups){
  return {categories:groups.categories,manual:Object.fromEntries(groups.manual)}
}
function match(text,word){
  const i=text.indexOf(word)
  if(i<0)return false
  if(!/^[a-z]{2,4}$/.test(word))return true
  return new RegExp('(?:^|[^a-z])'+word+'(?:$|[^a-z])').test(text)
}
export function assignGroups(tasks,groups){
  const choices=groups.categories.map(c=>({...c,keys:terms(c.words).map(normalize)}))
  const fallback=choices.find(c=>c.id==='general')
  for(const t of tasks){
    const pinned=choices.find(c=>c.id===groups.manual.get(t.id))
    let best=pinned||fallback,score=0
    if(!pinned){
      const fields=[normalize(t.title),normalize(t.project),normalize(t.request).split(/\n最近补充\n/)[0].slice(0,600)]
      for(const c of choices){
        const hits=c.keys.filter(k=>fields.some(s=>match(s,k)))
        if(!hits.length)continue
        // A user-defined rule takes priority over the starter rules.
        const points=(builtin(c.id)?0:100)+fields.reduce((n,s,i)=>n+[12,5,3][i]*Math.min(3,hits.filter(k=>match(s,k)).length),0)
        if(points>score){score=points;best=c}
      }
    }
    t.group=best.id;t.groupName=best.name;t.roomName=best.name
  }
}
export function arrange(staff,groups){
  const rooms=[],seats=[]
  for(const category of groups.categories){
    const members=staff.filter(t=>t.group===category.id)
    for(let start=0;start<members.length;start+=6){
      const slice=members.slice(start,start+6),page=start/6+1
      const name=category.name+(members.length>6?' '+page:'')
      const key=category.id+'-'+page
      rooms.push({key,name,n:slice.length,group:category.id,help:slice.filter(t=>t.status==='help').length})
      for(const t of slice){t.roomName=name;t.roomKey=key;seats.push(t)}
    }
  }
  return {rooms,seats}
}
